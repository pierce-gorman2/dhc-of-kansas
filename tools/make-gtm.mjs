// Makes google/gtm-container.json, which can be imported into Google Tag Manager.
import { writeFileSync } from 'node:fs';

const EVENTS = ['partner_cta_click', 'location_select', 'partner_type_select', 'partner_form_start', 'partner_form_submit', 'partner_form_error', 'contact_form_submit', 'order_online_click', 'directions_click', 'call_click', 'careers_click', 'catering_click', 'fundraiser_platform_click', 'outbound_link_click'];
const PARAMS = ['location_id', 'location_name', 'inquiry_type', 'cta_location', 'inquiry_id', 'source', 'topic', 'error_type', 'outbound_url', 'page_path'];
const base = { accountId: '0', containerId: '0' };
const text = (key, value) => ({ type: 'TEMPLATE', key, value });
const variable = [
  { ...base, variableId: '1', name: 'GA4 Measurement ID', type: 'c', parameter: [text('value', 'G-XXXXXXXXXX')] },
  ...PARAMS.map((name, i) => ({ ...base, variableId: String(i + 2), name: `DLV - ${name}`, type: 'v', parameter: [{ type: 'INTEGER', key: 'dataLayerVersion', value: '1' }, { type: 'BOOLEAN', key: 'setDefaultValue', value: 'false' }, text('name', name)] })),
];
const trigger = [{ ...base, triggerId: '1', name: 'DHC website events', type: 'CUSTOM_EVENT', customEventFilter: [{ type: 'MATCH_REGEX', parameter: [text('arg0', '{{_event}}'), text('arg1', `^(${EVENTS.join('|')})$`)] }] }];
const tag = [
  { ...base, tagId: '1', name: 'Google tag - GA4', type: 'googtag', parameter: [text('tagId', '{{GA4 Measurement ID}}')], firingTriggerId: ['2147479553'], tagFiringOption: 'ONCE_PER_EVENT' },
  { ...base, tagId: '2', name: 'GA4 - DHC website events', type: 'gaawe', firingTriggerId: ['1'], tagFiringOption: 'ONCE_PER_EVENT', parameter: [
    text('eventName', '{{Event}}'), text('measurementIdOverride', '{{GA4 Measurement ID}}'),
    { type: 'LIST', key: 'eventSettingsTable', list: PARAMS.map((p) => ({ type: 'MAP', map: [text('parameter', p), text('parameterValue', `{{DLV - ${p}}}`)] })) },
  ] },
];
writeFileSync(new URL('../google/gtm-container.json', import.meta.url), `${JSON.stringify({ exportFormatVersion: 2, containerVersion: { ...base, containerVersionId: '0', container: { ...base, name: 'DHC of Kansas', publicId: 'GTM-XXXXXXX', usageContext: ['WEB'] }, tag, trigger, variable, builtInVariable: [{ ...base, type: 'EVENT', name: 'Event' }, { ...base, type: 'PAGE_URL', name: 'Page URL' }, { ...base, type: 'PAGE_PATH', name: 'Page Path' }] } }, null, 2)}\n`);
