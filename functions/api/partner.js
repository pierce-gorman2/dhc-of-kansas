import { handleLead } from '../../server/leads.mjs';

export const onRequest = (context) => handleLead('partner', context);
