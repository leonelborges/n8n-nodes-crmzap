import type { INodeProperties } from 'n8n-workflow';

export const closeConversation: INodeProperties = {
	displayName: 'Close Conversation',
	name: 'closeTicket',
	type: 'boolean',
	default: false,
	description: 'Whether to close the conversation right after sending',
};

export const closingNote: INodeProperties = {
	displayName: 'Closing Note',
	name: 'observation',
	type: 'string',
	default: '',
	placeholder: 'e.g. Order delivered',
	description: 'Note saved on the conversation when it is closed',
};

export const queueId: INodeProperties = {
	displayName: 'Queue ID',
	name: 'queueId',
	type: 'number',
	default: 0,
	description: 'ID of the queue that receives the conversation. Leave 0 for none.',
};

export const userId: INodeProperties = {
	displayName: 'Agent ID',
	name: 'userId',
	type: 'number',
	default: 0,
	description: 'ID of the agent who becomes responsible for the conversation. Leave 0 for none.',
};

export const skipHistory: INodeProperties = {
	displayName: 'Skip History',
	name: 'noRegister',
	type: 'boolean',
	default: false,
	description: 'Whether to send without creating a contact or a conversation in CRM Zap',
};

export function phoneNumber(resource: string[], operation: string[]): INodeProperties {
	return {
		displayName: 'Phone Number',
		name: 'number',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. 5511999998888',
		description: 'Number with country and area code. Spaces and symbols are removed.',
		displayOptions: { show: { resource, operation } },
	};
}
