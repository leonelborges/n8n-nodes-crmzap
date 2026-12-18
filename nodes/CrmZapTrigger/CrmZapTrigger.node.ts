import { createHmac, timingSafeEqual } from 'crypto';
import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';

function isSignatureValid(rawBody: Buffer, signature: unknown, secret: string): boolean {
	const expected = Buffer.from(createHmac('sha256', secret).update(rawBody).digest('hex'));
	const received = Buffer.from(String(signature ?? ''));
	return expected.length === received.length && timingSafeEqual(expected, received);
}

export class CrmZapTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'CRM Zap Trigger',
		name: 'crmZapTrigger',
		icon: { light: 'file:../../icons/crmzap.svg', dark: 'file:../../icons/crmzap.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts the workflow when an order changes in CRM Zap',
		defaults: { name: 'CRM Zap Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'crmZapApi',
				required: true,
				displayOptions: { show: { verifySignature: [true] } },
			},
		],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName:
					'In CRM Zap, open <b>Webhooks</b>, create one webhook for each event below and paste the URL shown above. Webhooks need the catalog feature in your CRM Zap plan.',
				name: 'setupNotice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				default: ['order.created'],
				description: 'Events that start the workflow. Other events are ignored.',
				options: [
					{ name: 'Order Cancelled', value: 'order.cancelled' },
					{ name: 'Order Confirmed', value: 'order.confirmed' },
					{ name: 'Order Created', value: 'order.created' },
					{ name: 'Order Deleted', value: 'order.deleted' },
					{ name: 'Order Delivered', value: 'order.completed' },
					{ name: 'Order in Preparation', value: 'order.preparing' },
					{ name: 'Order Shipped', value: 'order.shipped' },
					{ name: 'Order Updated', value: 'order.updated' },
				],
			},
			{
				displayName: 'Verify Signature',
				name: 'verifySignature',
				type: 'boolean',
				required: true,
				default: false,
				description:
					'Whether to accept only calls signed with the Webhook Secret saved in the credential',
			},
		],
	};

	// CRM Zap has no API to register webhooks: the user pastes the URL there, so there is
	// nothing to create or remove when the workflow is turned on or off.
	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				return true;
			},
			async create(this: IHookFunctions): Promise<boolean> {
				return true;
			},
			async delete(this: IHookFunctions): Promise<boolean> {
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const request = this.getRequestObject();

		if (this.getNodeParameter('verifySignature')) {
			const { webhookSecret } = await this.getCredentials('crmZapApi');
			const signature = this.getHeaderData()['x-webhook-signature'];
			if (!webhookSecret || !isSignatureValid(request.rawBody, signature, String(webhookSecret))) {
				const response = this.getResponseObject();
				response.status(401).json({ message: 'Invalid signature' });
				return { noWebhookResponse: true };
			}
		}

		const body = this.getBodyData();
		const events = this.getNodeParameter('events') as string[];
		if (!events.includes(String(body.event))) {
			return { webhookResponse: { ignored: true } };
		}

		return { workflowData: [this.helpers.returnJsonArray(body as IDataObject)] };
	}
}
