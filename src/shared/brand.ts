/**
 * Everything that is specific to the company using this toolkit lives here.
 * Change these values (and nothing else) to adapt the toolkit to Bluewater's details.
 */
export const BRAND = {
  /** Short company name used in the interface, e.g. "Bluewater Hardware Forms". */
  name: 'Bluewater',
  /** Name as written in the form's texts and articles (the Odido form used "ODIDO"). */
  docName: 'Bluewater',
  /** Full legal name, printed on the form (company line and signature box). TODO: confirm, e.g. "Bluewater … B.V.". */
  legalName: 'Bluewater',
  /** Where the company is based, used in "… residing in <place> …". Leave empty to leave that part out. TODO: confirm. */
  residence: '',
  /** Department printed on the form and in the signature box. */
  department: 'OSS Support / IT Helpdesk',
  /** Places offered on the form (one click); the first is the default. Any other place can still be typed. */
  locations: ['Hoofddorp', 'Aberdeen'],
  /** Reply templates ("Replies" next to the hardware form) that go into the ticket's reply or note. */
  replies: true,
  /** false = the form has no Employee ID field (Bluewater does not use it). */
  employeeId: false,
  /** Default place on the form. */
  defaultLocation: 'Hoofddorp',
  /** Ticket-system addresses where the bookmark works and opens without a permission question ("*." = any subdomain). */
  serviceNowHosts: ['bluewater.freshservice.com'] as string[],
  /** false = no SharePoint laptop list: laptops come from the ticket system's assets (Freshservice) instead. */
  laptopList: false,
  /** Asset list in the ticket system, opened by "Check in Freshservice". */
  assetsUrl: 'https://bluewater.freshservice.com/cmdb/items',
  /** Address of the SharePoint laptop list ("Check in SharePoint"). TODO: add Bluewater's list. Empty = ask the user to set it. */
  laptopListUrl: '',
  /** Laptop names start with these prefixes (used to recognise device names in pasted text). Bluewater: plain numbers, no prefix. */
  devicePrefixes: [] as string[],
  /** Example device name shown in hints. */
  deviceExample: '123456',
  /** The ticket system the team works in. Every "ServiceNow" in the interface and on the form is shown as this. */
  ticketSystem: 'Freshservice',
  /** Example ticket reference shown in hints. */
  ticketExample: '#INC-123',
  /** false = the ticket system has no ServiceNow-style data download: paste the copied ticket page only. */
  pasteViaDownload: false,
};
