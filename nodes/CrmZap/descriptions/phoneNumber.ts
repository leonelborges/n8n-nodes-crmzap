import type { INodeProperties } from 'n8n-workflow';

import { phoneNumber } from './common';

export const phoneNumberDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['phoneNumber'] } },
		options: [
			{
				name: 'Check',
				value: 'check',
				description:
					'Check whether a number has WhatsApp. Uses the default QR code connection of the company.',
				action: 'Check phone number',
			},
		],
		default: 'check',
	},
	phoneNumber(['phoneNumber'], ['check']),
];
