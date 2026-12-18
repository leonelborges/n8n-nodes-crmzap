import type { INodeProperties } from 'n8n-workflow';

import {
	closeConversation,
	closingNote,
	phoneNumber,
	queueId,
	skipHistory,
	userId,
} from './common';

const show = { resource: ['message'] };

export const messageDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show },
		options: [
			{
				name: 'Send File',
				value: 'sendFile',
				description: 'Send an image, video, audio or document from binary data',
				action: 'Send file',
			},
			{
				name: 'Send Image From URL',
				value: 'sendImageUrl',
				description: 'Send an image from a public link and close the conversation',
				action: 'Send image from URL',
			},
			{
				name: 'Send Text',
				value: 'sendText',
				description: 'Send a text message',
				action: 'Send text message',
			},
		],
		default: 'sendText',
	},
	phoneNumber(['message'], ['sendText', 'sendFile', 'sendImageUrl']),
	{
		displayName: 'Text',
		name: 'text',
		type: 'string',
		typeOptions: { rows: 4 },
		required: true,
		default: '',
		placeholder: 'e.g. Your order is on its way',
		displayOptions: { show: { ...show, operation: ['sendText'] } },
	},
	{
		displayName: 'Input Binary Field',
		name: 'binaryPropertyName',
		type: 'string',
		required: true,
		default: 'data',
		hint: 'The name of the input field containing the file to send',
		displayOptions: { show: { ...show, operation: ['sendFile'] } },
	},
	{
		displayName: 'Image URL',
		name: 'imageUrl',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. https://example.com/photo.jpg',
		description:
			'Public address of the image. Works with connections made by QR code; for the official WhatsApp API, use Send File.',
		displayOptions: { show: { ...show, operation: ['sendImageUrl'] } },
	},
	{
		displayName: 'Caption',
		name: 'caption',
		type: 'string',
		default: '',
		placeholder: 'e.g. Invoice for July',
		displayOptions: { show: { ...show, operation: ['sendFile', 'sendImageUrl'] } },
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add option',
		default: {},
		displayOptions: { show: { ...show, operation: ['sendText', 'sendFile'] } },
		options: [
			userId,
			closeConversation,
			closingNote,
			queueId,
			{
				displayName: 'Sign as Agent',
				name: 'sendSignature',
				type: 'boolean',
				default: false,
				description: 'Whether to start the message with the name of the agent set in Agent ID',
			},
			skipHistory,
			{
				displayName: 'Tags',
				name: 'tags',
				type: 'string',
				default: '',
				placeholder: 'e.g. Feedback, VIP',
				description:
					'Comma-separated tags to add to the contact and the conversation, up to 10. Missing tags are created.',
			},
		],
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add option',
		default: {},
		displayOptions: { show: { ...show, operation: ['sendImageUrl'] } },
		options: [closingNote],
	},
];
