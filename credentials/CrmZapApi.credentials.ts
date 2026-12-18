import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class CrmZapApi implements ICredentialType {
	name = 'crmZapApi';

	displayName = 'CRM Zap API';

	icon: Icon = { light: 'file:../icons/crmzap.svg', dark: 'file:../icons/crmzap.dark.svg' };

	documentationUrl = 'https://github.com/leonelborges/n8n-nodes-crmzap#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: '',
			required: true,
			placeholder: 'e.g. https://api.example.com',
			description:
				'Address of your CRM Zap API, shown on the API page of CRM Zap. Leave out /api/messages/send.',
		},
		{
			displayName: 'Connection Token',
			name: 'accessToken',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'Token set on the WhatsApp connection in CRM Zap. Messages are sent from the connection that owns the token.',
		},
		{
			displayName: 'Webhook Secret',
			name: 'webhookSecret',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description:
				'Used only by the CRM Zap Trigger node. Enter the same secret you set on the webhook in CRM Zap to reject calls that are not signed with it.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.accessToken}}',
			},
		},
	};

	// Nothing is sent: without a number the API stops at validation and answers 400, but only
	// after accepting the token. There is no endpoint that answers 200 for every connection
	// type, so the body decides: an unknown token has its own text, and an answer without
	// "error" did not come from CRM Zap.
	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl.trim().replace(/\\/+$/, "")}}',
			url: '/api/messages/sendTemplate',
			method: 'POST',
			body: {},
			ignoreHttpStatusErrors: true,
		},
		rules: [
			{
				type: 'responseSuccessBody',
				properties: {
					key: 'error',
					value: "Invalid token. We'll try to assign a new one on next request",
					message:
						'CRM Zap does not recognize this Connection Token. Copy it again from the WhatsApp connection.',
				},
			},
			{
				type: 'responseSuccessBody',
				properties: {
					key: 'error',
					value: undefined,
					message: 'This address is not a CRM Zap API. Check the Base URL.',
				},
			},
		],
	};
}
