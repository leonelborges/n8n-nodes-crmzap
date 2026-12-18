import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodeListSearchResult,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { messageDescription } from './descriptions/message';
import { phoneNumberDescription } from './descriptions/phoneNumber';
import { templateDescription } from './descriptions/template';
import { crmZapApiRequest, crmZapApiRequestRaw, describeApiFailure } from './GenericFunctions';

/** Drops unset options: the API reads an empty or zero ID as a real one. */
function compact(options: IDataObject): IDataObject {
	return Object.fromEntries(
		Object.entries(options).filter(([, value]) => value !== '' && value !== 0 && value !== false),
	);
}

function getPhoneNumber(this: IExecuteFunctions, itemIndex: number): string {
	const digits = String(this.getNodeParameter('number', itemIndex)).replace(/\D/g, '');
	if (digits.length < 8) {
		throw new NodeOperationError(this.getNode(), "The 'Phone Number' is too short", {
			itemIndex,
			description: 'Include the country and area code, for example 5511999998888.',
		});
	}
	return digits;
}

async function sendFile(this: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	const binaryPropertyName = this.getNodeParameter('binaryPropertyName', itemIndex) as string;
	const binary = this.helpers.assertBinaryData(itemIndex, binaryPropertyName);
	const content = await this.helpers.getBinaryDataBuffer(itemIndex, binaryPropertyName);

	const form = new FormData();
	const fields: IDataObject = {
		number: getPhoneNumber.call(this, itemIndex),
		body: this.getNodeParameter('caption', itemIndex, '') as string,
		...compact(this.getNodeParameter('options', itemIndex, {})),
	};
	for (const [name, value] of Object.entries(fields)) form.append(name, String(value));
	form.append(
		'medias',
		new Blob([new Uint8Array(content)], { type: binary.mimeType }),
		binary.fileName ?? `file.${binary.fileExtension ?? 'bin'}`,
	);

	return await crmZapApiRequest.call(this, 'POST', '/send', form, undefined, itemIndex);
}

async function sendTemplate(this: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	const { headerParam, headerMediaUrl, headerMediaType, ...options } = this.getNodeParameter(
		'options',
		itemIndex,
		{},
	);
	const variables = this.getNodeParameter('bodyParams.values', itemIndex, []) as Array<{
		value: string;
	}>;

	const body: IDataObject = {
		number: getPhoneNumber.call(this, itemIndex),
		templateName: this.getNodeParameter('template', itemIndex, '', {
			extractValue: true,
		}) as string,
		...compact(options),
	};
	if (variables.length) body.bodyParams = variables.map(({ value }) => String(value));
	if (headerParam) body.headerParams = [String(headerParam)];
	if (headerMediaUrl) {
		body.headerMediaUrl = headerMediaUrl;
		body.headerMediaType = headerMediaType ?? 'image';
	}

	return await crmZapApiRequest.call(this, 'POST', '/sendTemplate', body, undefined, itemIndex);
}

async function checkNumber(this: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	const number = getPhoneNumber.call(this, itemIndex);
	const { statusCode, body } = await crmZapApiRequestRaw.call(this, 'POST', '/checkNumber', {
		number,
	});

	// The API answers 400 when the number has no WhatsApp, which is a valid result here.
	if (statusCode === 400 && body.existsInWhatsapp === false) {
		return { existsInWhatsapp: false, number };
	}
	if (statusCode >= 400) {
		throw new NodeOperationError(this.getNode(), describeApiFailure(statusCode, body), {
			itemIndex,
		});
	}
	return body;
}

async function getTemplates(this: IExecuteFunctions, itemIndex: number): Promise<IDataObject[]> {
	const filters = this.getNodeParameter('filters', itemIndex, {});
	const response = await crmZapApiRequest.call(
		this,
		'GET',
		'/templates',
		undefined,
		compact(filters),
		itemIndex,
	);
	const templates = (response.templates ?? []) as IDataObject[];
	return this.getNodeParameter('returnAll', itemIndex)
		? templates
		: templates.slice(0, this.getNodeParameter('limit', itemIndex) as number);
}

export class CrmZap implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'CRM Zap',
		name: 'crmZap',
		icon: { light: 'file:../../icons/crmzap.svg', dark: 'file:../../icons/crmzap.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Send WhatsApp messages, files and templates with CRM Zap',
		defaults: { name: 'CRM Zap' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'crmZapApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Message', value: 'message' },
					{ name: 'Phone Number', value: 'phoneNumber' },
					{ name: 'Template', value: 'template' },
				],
				default: 'message',
			},
			...messageDescription,
			...phoneNumberDescription,
			...templateDescription,
		],
	};

	methods = {
		listSearch: {
			async searchTemplates(
				this: ILoadOptionsFunctions,
				filter?: string,
			): Promise<INodeListSearchResult> {
				const response = await crmZapApiRequest.call(this, 'GET', '/templates', undefined, {
					status: 'APPROVED',
				});
				const term = filter?.toLowerCase() ?? '';
				return {
					results: ((response.templates ?? []) as IDataObject[])
						.filter(({ name }) => String(name).toLowerCase().includes(term))
						.map(({ name, language }) => ({
							name: `${String(name)} (${String(language)})`,
							value: String(name),
						})),
				};
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i);
				const operation = this.getNodeParameter('operation', i);
				let result: IDataObject | IDataObject[];

				if (resource === 'message' && operation === 'sendText') {
					result = await crmZapApiRequest.call(
						this,
						'POST',
						'/send',
						{
							number: getPhoneNumber.call(this, i),
							body: this.getNodeParameter('text', i) as string,
							...compact(this.getNodeParameter('options', i, {})),
						},
						undefined,
						i,
					);
				} else if (resource === 'message' && operation === 'sendFile') {
					result = await sendFile.call(this, i);
				} else if (resource === 'message' && operation === 'sendImageUrl') {
					result = await crmZapApiRequest.call(
						this,
						'POST',
						'/send/linkImage',
						{
							number: getPhoneNumber.call(this, i),
							url: this.getNodeParameter('imageUrl', i) as string,
							caption: this.getNodeParameter('caption', i, '') as string,
							...compact(this.getNodeParameter('options', i, {})),
						},
						undefined,
						i,
					);
				} else if (resource === 'template' && operation === 'send') {
					result = await sendTemplate.call(this, i);
				} else if (resource === 'template' && operation === 'getAll') {
					result = await getTemplates.call(this, i);
				} else if (resource === 'phoneNumber' && operation === 'check') {
					result = await checkNumber.call(this, i);
				} else {
					throw new NodeOperationError(
						this.getNode(),
						`The operation '${operation}' is not available for '${resource}'`,
						{ itemIndex: i },
					);
				}

				returnData.push(
					...this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(result), {
						itemData: { item: i },
					}),
				);
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: (error as Error).message },
						pairedItem: { item: i },
					});
					continue;
				}
				if (error instanceof NodeOperationError) {
					throw new NodeOperationError(this.getNode(), error, { itemIndex: i });
				}
				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
