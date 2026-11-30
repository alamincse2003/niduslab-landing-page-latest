/* assets/js/site-data.js
 *
 * ROLE: the one source of truth for data the scripts render — products, the connections between them,
 * offices and contact details. Loaded as a classic script (works on file://, where
 * fetch() of local JSON is blocked) and exposed as window.NIDUS_DATA.
 *
 * Paths in this file are written from the site root (`assets/…`) and page links as bare file names
 * (`about.html`); the scripts turn them into real URLs with asset() and page() below.
 *
 * To add or edit a product: change its entry in `products` (status 'live' or 'soon'); cards, the
 * products menu counts and the family map all read from here. Counts are never typed in copy — the
 * pages compute them from this list (the NidusERP landing's "no typed count" rule).
 *
 * Facts come from the live sites (niduslab.com, nidusjob.com, nidustime.com, niduserp.com, azkinc.com);
 * connections and some statuses follow the owner's gate answers for this PROPOSED site
 * (docs/04-site-plan.md §13–§14).
 */
(function () {
  'use strict';

  /* Pages live in two places: index.html at the root and every other page in pages/. Links and image paths
     built by the scripts are resolved from the site root, found from this script's own URL, so they work
     from either folder and on file:// as well as on a web server. */
  var me = document.currentScript;
  var ROOT = me && me.src ? me.src.replace(/assets\/js\/site-data\.js(?:[?#].*)?$/, '') : '';
  function asset(path) {
    return path ? ROOT + path : path;
  }
  function page(file) {
    if (!file) return file;
    var cut = file.search(/[?#]/);
    var name = cut === -1 ? file : file.slice(0, cut);
    var rest = cut === -1 ? '' : file.slice(cut);
    return ROOT + (name === 'index.html' ? '' : 'pages/') + name + rest;
  }

  /* Order = the order products appear in grids, the marquee and lists. NidusJob leads, as NidusLab's
     flagship (owner, 2026-11-19); wide cards span two columns on large screens. */
  var products = [
    {
      id: 'nidusjob', name: 'NidusJob', parts: ['Nidus', 'Job'], hue: 'job', status: 'live', wide: true,
      logo: 'assets/img/logos/nidusjob.webp', page: 'nidusjob.html', url: 'https://nidusjob.com',
      category: 'Hiring and job search',
      tagline: "Bangladesh's AI and human-powered job marketplace.",
      bullets: ['Nijo, an AI job assistant in English and Bangla', 'A match score on every job', 'Employer hiring and C-suite search'],
      shares: 'Sends hired candidates to NidusTime and new managers to AZKINC coaching; NidusAgent searches, recommends, posts and applies for jobs.'
    },
    {
      id: 'nidustime', name: 'NidusTime', parts: ['Nidus', 'Time'], hue: 'time', status: 'live',
      logo: 'assets/img/logos/nidustime.webp', page: 'nidustime.html', url: 'https://nidustime.com',
      category: 'HR, attendance and payroll',
      tagline: 'Run every HR operation from one platform, from hire to retire.',
      bullets: ['Attendance from phones and ZKTeco devices', 'Payroll runs with PDF payslips', 'Leave, shifts, projects and team chat'],
      shares: 'Takes new hires from NidusJob and sends approved payroll and expenses to NidusERP.'
    },
    {
      id: 'nidus-erp', name: 'NidusERP', parts: ['Nidus', 'ERP'], hue: 'erp', status: 'live',
      logo: 'assets/img/logos/niduserp.webp', page: 'nidus-erp.html', url: 'https://niduserp.com/',
      category: 'Accounting, inventory and POS',
      tagline: 'Run the whole business on books that always balance.',
      bullets: ['Double-entry books with VAT, VDS and WHT', 'Inventory valued FIFO or weighted average', 'Point of sale that posts every sale'],
      shares: 'Receives payroll, fees and orders from the other products and turns them into ledger entries.'
    },
    {
      id: 'azkinc', name: 'AZKINC', parts: ['AZ', 'KINC'], hue: 'azk', status: 'live',
      logo: 'assets/img/logos/azkinc.webp', page: 'azkinc.html', url: 'https://www.azkinc.com',
      category: 'Coaching and consulting marketplace',
      tagline: 'Book certified coaches in business, career, life, finance and wellness.',
      bullets: ['Seven coaching categories', 'Video calls, chat and booking built in', 'Become a coach or an Icon'],
      shares: 'Gives leadership coaching to managers hired through NidusJob.'
    },
    {
      id: 'niduscampus', name: 'NidusCampus', parts: ['Nidus', 'Campus'], hue: 'campus', status: 'live',
      logo: null, letter: 'C', page: 'niduscampus.html', url: null,
      category: 'LMS for schools, colleges and universities',
      tagline: 'Courses, assessments, grades and analytics for every kind of school.',
      bullets: ['Courses, learning paths and assessments', 'A grade centre with audit trails', 'Mobile learning and analytics'],
      shares: 'Posts tuition fees to NidusERP and staff attendance to NidusTime.'
    },
    {
      id: 'career-college', name: 'Career College', parts: ['Career ', 'College'], hue: 'edu', status: 'live',
      logo: 'assets/img/logos/career-college.webp', page: null, url: null,
      category: 'Career-focused learning',
      tagline: 'Career-focused learning with guided mentorship.',
      bullets: ['Career-focused courses', 'Guided mentorship', 'Job-ready skills'],
      shares: 'Sends graduates with verified skills to NidusJob as ready candidates.'
    },
    {
      id: 'nidusagent', name: 'NidusAgent', parts: ['Nidus', 'Agent'], hue: 'agent', status: 'live', wide: true,
      logo: null, letter: 'A', page: 'nidusagent.html', url: null,
      category: 'Custom AI agents, by iALab',
      tagline: 'AI agents built for your business and trained on your data.',
      bullets: ['Custom AI agents and chatbots', 'Workflow automation and smart search', 'Connected to your Nidus products'],
      shares: 'Reads and acts on data in every Nidus product through their APIs.'
    },
    {
      id: 'niduscart', name: 'NidusCart', parts: ['Nidus', 'Cart'], hue: 'cart', status: 'soon',
      logo: 'assets/img/logos/niduscart.webp', page: null, url: null,
      category: 'E-commerce and multi-vendor marketplace',
      tagline: 'Online stores and marketplaces with orders, payments and delivery.',
      bullets: ['Storefronts and vendor accounts', 'Orders, payments and delivery', 'Reviews and featured listings'],
      shares: 'Will send online orders to NidusERP as invoices and stock movements.'
    },
    {
      id: 'nidushealth', name: 'NidusHealth', parts: ['Nidus', 'Health'], hue: 'soon', status: 'soon',
      logo: null, letter: 'H', page: null, url: null,
      category: 'Clinic and hospital management',
      tagline: 'Patient records, appointments, labs and prescriptions in one place.',
      bullets: ['Patient records and scheduling', 'Lab requests and results', 'Electronic prescriptions'],
      shares: 'Will post patient billing to NidusERP.'
    },
    {
      id: 'nidusrealty', name: 'NidusRealty', parts: ['Nidus', 'Realty'], hue: 'soon', status: 'soon',
      logo: null, letter: 'R', page: null, url: null,
      category: 'Property and rental management',
      tagline: 'Listings, leases, rent collection and maintenance requests.',
      bullets: ['Property listings and search', 'Leases and online rent', 'Maintenance requests'],
      shares: 'Will post rent collections to NidusERP.'
    }
  ];

  /* Connections drawn on the family map. status 'live' = moves on the map; 'planned' = still, dashed.
     `flow` is the short label that travels along a live line. */
  /* Order matters: a product's links are listed in this order, and NidusJob → NidusTime → NidusERP is always kept
     (owner, 2026-11-20: "in cases where these three comes together, maintain the sequence, job, time, finally erp"). */
  var connections = [
    { from: 'nidusjob', to: 'nidustime', status: 'live', flow: 'new hire', label: 'A hired candidate becomes an employee record' },
    { from: 'nidustime', to: 'nidus-erp', status: 'live', flow: 'payroll', label: 'Approved payroll and expenses post to the ledger' },
    { from: 'career-college', to: 'nidusjob', status: 'live', flow: 'graduates', label: 'Graduates join as candidates with verified skills' },
    { from: 'niduscampus', to: 'nidustime', status: 'live', flow: 'staff', label: 'Teacher and staff attendance feeds payroll' },
    { from: 'niduscampus', to: 'nidus-erp', status: 'live', flow: 'fees', label: 'Tuition fees post as receivables' },
    { from: 'nidusjob', to: 'azkinc', status: 'live', flow: 'coaching', label: 'New managers book leadership coaching' },
    /* owner, 2026-11-20: "the nidusJob is also connected with the nidusAgent"; what the agents do there, in the owner's
       words: "Searches jobs, auto recommend jobs and job seekers, auto post jobs. auto apply for jobs, build resumes,
       cover letters, create profiles" (NidusJob's own pages say CV, so the copy does too) */
    { from: 'nidusagent', to: 'nidusjob', status: 'live', flow: 'AI', label: 'Agents recommend jobs and candidates, post and apply for jobs, and write CVs' },
    { from: 'nidusagent', to: 'nidustime', status: 'live', flow: 'AI', label: 'Agents handle routine HR requests' },
    { from: 'nidusagent', to: 'nidus-erp', status: 'live', flow: 'AI', label: 'Agents answer questions from your books' },
    { from: 'niduscart', to: 'nidus-erp', status: 'planned', flow: 'orders', label: 'Online orders will become invoices and stock movements' },
    { from: 'nidushealth', to: 'nidus-erp', status: 'planned', flow: 'billing', label: 'Patient billing will post to the ledger' },
    { from: 'nidusrealty', to: 'nidus-erp', status: 'planned', flow: 'rent', label: 'Rent collections will post to the ledger' },
    { from: 'custom', to: 'hub', status: 'live', flow: 'your data', label: 'Your custom system uses the same sign-in and connects to the products' }
  ];

  /* Ring order keeps connected products close together. */
  var ring = ['azkinc', 'nidusjob', 'career-college', 'niduscampus', 'nidustime', 'nidus-erp',
    'niduscart', 'nidushealth', 'nidusrealty', 'custom', 'nidusagent'];


  window.NIDUS_DATA = {
    asset: asset,   /* asset('assets/img/x.webp') → URL from the site root */
    page: page,     /* page('contact.html?intent=demo') → URL of a page in pages/ (or index.html) */
    products: products,
    connections: connections,
    ring: ring,
    /* Any entry may carry logoErp next to logo: a version of its logo for the NidusERP colour theme, which
       render.themedImgs shows in that theme (the header's NidusLab logo works this way). */
    /* The centre of the family map is the Nidus ecosystem (owner, 2026-11-19: "Use the logo inside the glob, and
       change the niduslab to nidus ecosystem"), with its own logo — the same in both colour themes. */
    hub: { id: 'hub', name: 'Nidus Ecosystem', parts: ['Nidus ', 'Ecosystem'], hue: 'eco', logo: 'assets/img/logos/nidus-ecosystem.webp',
      shares: 'One team behind the whole Nidus ecosystem: it designs, builds and supports every product, with one sign-in and one support desk.' },
    custom: { id: 'custom', name: 'Your software', parts: ['Your ', 'software'], hue: 'custom', letter: '{ }',
      category: 'Custom software, built by NidusLab',
      shares: 'Your custom system joins the ecosystem: same sign-in, same support, connected to the products you use.' },
    offices: [
      { city: 'Dhaka', tz: 'Asia/Dhaka', address: 'Ga 27/4, Shahjadpur, 4th Floor (West), Gulshan, Dhaka 1212, Bangladesh' },
      { city: 'New York', tz: 'America/New_York', address: '42-50 24th St, Long Island City, NY 11101, USA' }
    ],
    /* TODO(§4.4 / owner Q11): forms send nowhere in this proposed site. Set a real URL here to POST the JSON
       contract in docs/05-lead-api-contract.md. */
    formEndpoint: null
  };
})();
