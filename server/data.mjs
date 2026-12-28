// Written by build.mjs from site/data/. Do not edit.
export const locations = [
 {
  "id": "1516",
  "store_number": "1516",
  "name": "East Wichita",
  "title": "Wichita – Greenwich Rd",
  "slug": "wichita-greenwich",
  "address": "2692 N Greenwich Rd",
  "city": "Wichita",
  "state": "KS",
  "zip": "67226",
  "status": "open",
  "opening_label": "Now Open",
  "hours": [
   {
    "days": [
     "Sun",
     "Mon",
     "Tue",
     "Wed",
     "Thu"
    ],
    "opens": "11:00",
    "closes": "22:00"
   },
   {
    "days": [
     "Fri",
     "Sat"
    ],
    "opens": "11:00",
    "closes": "23:00"
   }
  ],
  "phone": "",
  "order_url": "",
  "maps_url": "",
  "apply_url": "https://harri.com/dhc1516",
  "image": "east-wichita-night",
  "image_alt": "Dave's Hot Chicken in East Wichita at night, with the red sign lit",
  "lat": null,
  "lng": null,
  "eom_page": "eom-east-wichita",
  "partner_enabled": true,
  "notify_emails": []
 },
 {
  "id": "1519",
  "store_number": "1519",
  "name": "Manhattan",
  "title": "Manhattan – Leavenworth St",
  "slug": "manhattan-leavenworth",
  "address": "214 Leavenworth St",
  "city": "Manhattan",
  "state": "KS",
  "zip": "66502",
  "status": "coming_soon",
  "opening_label": "Opening 2027",
  "hours": [],
  "phone": "",
  "order_url": "",
  "maps_url": "",
  "apply_url": "https://harri.com/dhc1519",
  "image": "manhattan",
  "image_alt": "Rendering of the Manhattan Dave's Hot Chicken storefront",
  "lat": null,
  "lng": null,
  "eom_page": "eom-manhattan",
  "partner_enabled": true,
  "notify_emails": []
 },
 {
  "id": "west-wichita",
  "store_number": "",
  "name": "West Wichita",
  "title": "West Wichita",
  "slug": "west-wichita",
  "address": "",
  "city": "Wichita",
  "state": "KS",
  "zip": "",
  "status": "coming_soon",
  "opening_label": "Opening 2027",
  "hours": [],
  "phone": "",
  "order_url": "",
  "maps_url": "",
  "apply_url": "",
  "image": "",
  "image_alt": "",
  "lat": null,
  "lng": null,
  "eom_page": "eom-west-wichita",
  "partner_enabled": true,
  "notify_emails": []
 },
 {
  "id": "lawrence",
  "store_number": "",
  "name": "Lawrence",
  "title": "Lawrence",
  "slug": "lawrence",
  "address": "",
  "city": "Lawrence",
  "state": "KS",
  "zip": "",
  "status": "coming_soon",
  "opening_label": "Opening 2027",
  "hours": [],
  "phone": "",
  "order_url": "",
  "maps_url": "",
  "apply_url": "",
  "image": "",
  "image_alt": "",
  "lat": null,
  "lng": null,
  "eom_page": "eom-lawrence",
  "partner_enabled": true,
  "notify_emails": []
 },
 {
  "id": "topeka",
  "store_number": "",
  "name": "Topeka",
  "title": "Topeka",
  "slug": "topeka",
  "address": "",
  "city": "Topeka",
  "state": "KS",
  "zip": "",
  "status": "future",
  "opening_label": "Opening TBD",
  "hours": [],
  "phone": "",
  "order_url": "",
  "maps_url": "",
  "apply_url": "",
  "image": "",
  "image_alt": "",
  "lat": null,
  "lng": null,
  "eom_page": "eom-topeka",
  "partner_enabled": true,
  "notify_emails": []
 }
];
export const partner = {
 "contact_methods": [
  "Email",
  "Phone call",
  "Text message"
 ],
 "types": [
  {
   "id": "fundraiser",
   "label": "Fundraiser / Spirit Night",
   "short": "Fundraisers & Spirit Nights",
   "blurb": "Raise money for a school, team, church or nonprofit.",
   "details_needed": "how fundraisers work, lead time and the share given back",
   "fields": [
    {
     "name": "organization_type",
     "label": "Organization type",
     "type": "select",
     "required": true,
     "options": [
      "K-12 school",
      "College",
      "Youth sports",
      "Church",
      "Nonprofit",
      "Other"
     ]
    },
    {
     "name": "preferred_date",
     "label": "Preferred date",
     "type": "date"
    },
    {
     "name": "backup_date",
     "label": "Backup date",
     "type": "date"
    },
    {
     "name": "estimated_supporters",
     "label": "Estimated supporters",
     "type": "number"
    },
    {
     "name": "fundraiser_format",
     "label": "Fundraiser format",
     "type": "select",
     "options": [],
     "options_needed": "fundraiser formats offered"
    },
    {
     "name": "notes",
     "label": "Anything else we should know?",
     "type": "textarea"
    }
   ]
  },
  {
   "id": "catering",
   "label": "Catering & Large Orders",
   "short": "Catering",
   "blurb": "Feed an office, a team or a big event.",
   "details_needed": "catering minimums, lead time and delivery area",
   "fields": [
    {
     "name": "event_date",
     "label": "Event date",
     "type": "date",
     "required": true
    },
    {
     "name": "event_time",
     "label": "Event time",
     "type": "time"
    },
    {
     "name": "headcount",
     "label": "Headcount",
     "type": "number",
     "required": true
    },
    {
     "name": "fulfillment",
     "label": "Pickup or delivery",
     "type": "select",
     "options": [
      "Pickup",
      "Delivery"
     ]
    },
    {
     "name": "delivery_address",
     "label": "Delivery address",
     "type": "text"
    },
    {
     "name": "budget_range",
     "label": "Budget range",
     "type": "text"
    },
    {
     "name": "dietary_notes",
     "label": "Spice or dietary notes",
     "type": "text"
    },
    {
     "name": "notes",
     "label": "Anything else we should know?",
     "type": "textarea"
    }
   ]
  },
  {
   "id": "sponsorship",
   "label": "Community / School / Athletics / NIL Sponsorship or Donation",
   "short": "Sponsorships & Donations",
   "blurb": "Schools, athletics, NIL athletes, nonprofits and community events.",
   "details_needed": "what you sponsor or donate, and lead time",
   "org_label": "Organization, athlete or team name",
   "fields": [
    {
     "name": "sponsorship_for",
     "label": "This is for a",
     "type": "select",
     "required": true,
     "options": [
      "School",
      "Athletics program",
      "NIL athlete",
      "Nonprofit",
      "Community event"
     ]
    },
    {
     "name": "request_type",
     "label": "Request",
     "type": "select",
     "required": true,
     "options": [
      "Sponsorship",
      "Donation",
      "Gift cards",
      "Appearance",
      "Other"
     ]
    },
    {
     "name": "event_date",
     "label": "Event date",
     "type": "date"
    },
    {
     "name": "expected_attendance",
     "label": "Expected attendance",
     "type": "number"
    },
    {
     "name": "recognition_offered",
     "label": "Recognition offered",
     "type": "text"
    },
    {
     "name": "notes",
     "label": "Anything else we should know?",
     "type": "textarea"
    }
   ]
  },
  {
   "id": "real_estate",
   "label": "Real Estate & Site Opportunities",
   "short": "Real Estate",
   "blurb": "Show us a site for a future Kansas restaurant.",
   "details_needed": "site criteria you want to share publicly",
   "name_label": "Broker or owner name",
   "org_label": "Company",
   "fields": [
    {
     "name": "property_address",
     "label": "Property address",
     "type": "text",
     "required": true
    },
    {
     "name": "property_city",
     "label": "City",
     "type": "text",
     "required": true
    },
    {
     "name": "site_type",
     "label": "Site type",
     "type": "select",
     "options": [
      "Endcap",
      "Freestanding",
      "Inline",
      "Land",
      "Other"
     ]
    },
    {
     "name": "square_footage",
     "label": "Square footage",
     "type": "number"
    },
    {
     "name": "drive_thru",
     "label": "Drive-thru",
     "type": "select",
     "options": [
      "Yes",
      "No"
     ]
    },
    {
     "name": "availability_date",
     "label": "Available from",
     "type": "date"
    },
    {
     "name": "listing_link",
     "label": "Listing link",
     "type": "url"
    },
    {
     "name": "notes",
     "label": "Anything else we should know?",
     "type": "textarea"
    }
   ]
  },
  {
   "id": "creator",
   "label": "Local Creator / Brand Collab",
   "short": "Creators & Brands",
   "blurb": "Make something together with a local store.",
   "details_needed": "what you look for in a collab",
   "org_label": "Brand or channel name",
   "fields": [
    {
     "name": "platforms_handles",
     "label": "Platforms and handles",
     "type": "text",
     "required": true
    },
    {
     "name": "audience_location",
     "label": "Where is your audience?",
     "type": "text"
    },
    {
     "name": "follower_count",
     "label": "Follower count",
     "type": "number"
    },
    {
     "name": "collab_idea",
     "label": "Your idea",
     "type": "textarea",
     "required": true
    },
    {
     "name": "proposed_dates",
     "label": "Proposed dates",
     "type": "text"
    },
    {
     "name": "notes",
     "label": "Anything else we should know?",
     "type": "textarea"
    }
   ]
  },
  {
   "id": "other",
   "label": "Other / Media",
   "short": "Other & Media",
   "blurb": "Media requests, or anything that doesn't fit above.",
   "fields": [
    {
     "name": "subject",
     "label": "Subject",
     "type": "text",
     "required": true
    },
    {
     "name": "message",
     "label": "Message",
     "type": "textarea",
     "required": true
    }
   ]
  }
 ]
};
export const site = {
 "name": "DHC of Kansas",
 "url": "https://dhcofkansas.com",
 "linkedin": "https://www.linkedin.com/company/dhcofkansas",
 "show_placeholders": false,
 "gtm_id": "",
 "turnstile_site_key": "",
 "public_email": "",
 "public_phone": "",
 "response_time": "",
 "fundraiser_platform_url": "",
 "franchisor_disclaimer": "",
 "routing": {
  "default": [
   "pierce@lcpsa.net"
  ],
  "by_type": {
   "real_estate": [],
   "fundraiser": [],
   "catering": [],
   "sponsorship": [],
   "creator": [],
   "other": [],
   "contact": []
  }
 }
};
