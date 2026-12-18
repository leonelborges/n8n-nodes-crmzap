import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

const KNOWN_MESSAGES: Record<string, string> = {
	ERR_WAPP_NOT_CONNECTED:
		'The WhatsApp connection is offline. Reconnect it in CRM Zap and run the node again.',
	ERR_WAPP_PAUSED:
		'The WhatsApp connection is paused. Resume it in CRM Zap and run the node again.',
	ERR_WAPP_NOT_INITIALIZED:
		'The WhatsApp connection is still starting. Wait until it shows as connected in CRM Zap.',
	ERR_WAPP_NOT_FOUND: 'No WhatsApp connection uses this token. Check the Connection Token.',
	ERR_SESSION_EXPIRED: 'The Connection Token is missing. Add it to the CRM Zap credential.',
};

export function normalizeBaseUrl(baseUrl: unknown): string {
	return String(baseUrl ?? '')
		.trim()
		.replace(/\/+$/, '');
}

export function describeApiFailure(statusCode: number, body: unknown): string {
	const raw =
		body && typeof body === 'object'
			? String((body as IDataObject).error ?? (body as IDataObject).message ?? '')
			: '';

	if (KNOWN_MESSAGES[raw]) return KNOWN_MESSAGES[raw];
	if (statusCode === 403 && raw.startsWith('Invalid token')) {
		return 'CRM Zap does not recognize this Connection Token. Copy it again from the WhatsApp connection.';
	}
	return raw || `CRM Zap answered with status ${statusCode}`;
}

/** File uploads are not sent as JSON, so their answer may arrive as text. */
function parseBody(body: IDataObject | string | undefined): IDataObject {
	if (typeof body !== 'string') return body ?? {};
	try {
		return JSON.parse(body) as IDataObject;
	} catch {
		return { message: body.slice(0, 300) };
	}
}

interface ApiResponse {
	statusCode: number;
	body: IDataObject;
}

/** Returns every HTTP answer, so callers can treat a given status as a valid result. */
export async function crmZapApiRequestRaw(
	this: IExecuteFunctions | ILoadOptionsFunctions,
	method: IHttpRequestMethods,
	endpoint: string,
	body?: IDataObject | FormData,
	qs?: IDataObject,
): Promise<ApiResponse> {
	const credentials = await this.getCredentials('crmZapApi');

	const options: IHttpRequestOptions = {
		method,
		url: `${normalizeBaseUrl(credentials.baseUrl)}/api/messages${endpoint}`,
		returnFullResponse: true,
		ignoreHttpStatusErrors: true,
		json: !(body instanceof FormData),
	};
	if (body) options.body = body;
	if (qs) options.qs = qs;

	const response = (await this.helpers.httpRequestWithAuthentication.call(
		this,
		'crmZapApi',
		options,
	)) as { statusCode: number; body: IDataObject | string };

	return { statusCode: response.statusCode, body: parseBody(response.body) };
}

export async function crmZapApiRequest(
	this: IExecuteFunctions | ILoadOptionsFunctions,
	method: IHttpRequestMethods,
	endpoint: string,
	body?: IDataObject | FormData,
	qs?: IDataObject,
	itemIndex?: number,
): Promise<IDataObject> {
	const response = await crmZapApiRequestRaw.call(this, method, endpoint, body, qs);

	if (response.statusCode >= 400) {
		throw new NodeApiError(this.getNode(), response.body as JsonObject, {
			message: describeApiFailure(response.statusCode, response.body),
			httpCode: String(response.statusCode),
			itemIndex,
		});
	}

	return response.body;
}
