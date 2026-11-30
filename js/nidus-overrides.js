/* js/nidus-overrides.js
 *
 * Changes to the NidusLab-website data for THIS landing page only (the reference site's own files stay as they are).
 * Runs right after NidusLab-website/assets/js/site-data.js and before the map and product cards are built.
 *
 * The product family shown here is NidusLab's official list (owner, 2026-11-29):
 *   NidusERP, NidusJob, NidusTime, NidusCareer, NidusCart, NidusHealth, NidusRealty, iALab (highlighted), AZKINC.
 *  - NidusCampus is not shown.
 *  - The reference site's "NidusAgent" is shown as iALab, NidusLab's AI Lab (its agents are built by iALab).
 *  - The reference site's "Career College" is shown as NidusCareer.
 *  - The "Your software" map node is not shown (custom software is not a product; it has its own section).
 * Internal ids (nidusagent, career-college) are kept, because the reference map script tours the nodes by id.
 * Logo paths are relative to NidusLab-website/, so '../assets/…' points at this page's own images.
 */
(function () {
  'use strict';
  var D = window.NIDUS_DATA;
  if (!D) return;
  var HIDE = ['niduscampus', 'custom'];

  function find(id) {
    for (var i = 0; i < D.products.length; i++) if (D.products[i].id === id) return D.products[i];
    return null;
  }

  var ialab = find('nidusagent');
  if (ialab) {
    ialab.name = 'iALab';
    ialab.parts = ['iA', 'Lab'];
    ialab.hue = 'ialab';
    ialab.logo = '../assets/images/brand/ialab-logo.svg';
    ialab.letter = null;
    ialab.url = 'https://ialab2026.netlify.app/';
    ialab.category = 'AI agents and automation';
    ialab.tagline = 'Our AI Lab builds agents, chatbots and automation trained on your data, working across every Nidus product.';
    ialab.bullets = ['Custom AI agents and chatbots', 'Workflow automation and smart search', 'Works across NidusJob, NidusTime and NidusERP'];
    ialab.shares = 'iALab agents read and act on data in every Nidus product through their APIs.';
  }

  var career = find('career-college');
  if (career) {
    career.name = 'NidusCareer';
    career.parts = ['Nidus', 'Career'];
    career.logo = '../assets/images/brand/product-niduscareer.webp';
    career.url = 'https://niduscareer.com/';
    career.category = 'Career guidance and admissions';
    career.tagline = 'Career guidance and admissions, matching students with the right colleges.';
    career.bullets = ['Career guidance for students', 'College admissions in one place', 'Students join NidusJob as candidates'];
    career.shares = 'Sends students and graduates to NidusJob as ready candidates.';
  }

  var job = find('nidusjob');
  if (job) job.shares = 'Sends hired candidates to NidusTime and new managers to AZKINC coaching; iALab agents search, recommend, post and apply for jobs.';

  D.products = D.products.filter(function (p) {
    return HIDE.indexOf(p.id) === -1;
  });
  D.connections = D.connections.filter(function (c) {
    return HIDE.indexOf(c.from) === -1 && HIDE.indexOf(c.to) === -1;
  });
  D.connections.forEach(function (c) {
    if (c.from === 'career-college') c.label = 'Students and graduates join as candidates';
  });

  /* Grid order (owner, 2026-11-30): iALab, NidusTime, NidusJob, NidusCareer, NidusERP, AZKINC; every card one column (two rows of three). */
  var ORDER = ['nidusagent', 'nidustime', 'nidusjob', 'career-college', 'nidus-erp', 'azkinc', 'niduscart', 'nidushealth', 'nidusrealty'];
  D.products.sort(function (a, b) {
    return ORDER.indexOf(a.id) - ORDER.indexOf(b.id);
  });
  D.products.forEach(function (p) {
    p.wide = false;
  });

  /* Map ring, clockwise from the top: iALab, then the main flow NidusJob → NidusTime → NidusERP side by side, the
     products that will post to NidusERP next to it, and NidusCareer and AZKINC close to NidusJob. Fewer lines cross. */
  D.ring = ['nidusagent', 'nidusjob', 'nidustime', 'nidus-erp', 'niduscart', 'nidushealth', 'nidusrealty', 'azkinc', 'career-college'];
})();
