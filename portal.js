(function () {
  "use strict";

  var script = document.currentScript;
  var FUNCTIONS_URL = (script && script.getAttribute("data-functions-url")) || "";
  var TOKEN_PATTERN = /^[a-f0-9]{32}$/;
  var HIDDEN = "is-hidden";
  var HTML2PDF = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
  var SAVE_DELAY = 3000;
  var CHECKOUT_URL = (script && script.getAttribute("data-checkout-url")) || "https://saywhen-checkout.hannah-8a1.workers.dev/";

  var portal = (window.SayWhenPortal = { token: null, client: null, answers: {}, state: null, purchaseId: null, purchase: null });
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

  function callFunction(name, body, keepalive) {
    return fetch(FUNCTIONS_URL.replace(/\/$/, "") + "/" + name, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive: !!keepalive,
    }).then(function (res) {
      if (!res.ok) throw new Error(name + " returned " + res.status);
      return res.json();
    });
  }

  function showState(name) {
    var sections = document.querySelectorAll("[data-state]");
    var found = false;
    sections.forEach(function (el) {
      var match = el.getAttribute("data-state") === name;
      el.classList.toggle(HIDDEN, !match);
      if (match) found = true;
    });
    if (!found && name !== "invalid") showState("invalid");
    portal.state = name;
  }

  function fillClient(client) {
    if (!client) return;
    var first = (client.name || "").trim().split(/\s+/)[0];
    document.querySelectorAll('[data-client="name"]').forEach(function (el) {
      if (first) el.textContent = first;
    });
  }

  function load() {
    var token = window.location.hash.replace(/^#/, "").trim().toLowerCase();

    if (!FUNCTIONS_URL) {
      console.error("Say When portal: add data-functions-url to the script tag.");
      return showState("error");
    }
    if (!TOKEN_PATTERN.test(token)) return showState("invalid");

    showState("loading");
    portal.token = token;
    var wanted = (new URLSearchParams(window.location.search).get("p") || "").toLowerCase();

    callFunction("get-portal", UUID.test(wanted) ? { token: token, purchase_id: wanted } : { token: token })
      .then(function (data) {
        portal.client = data.client || null;
        portal.answers = data.answers || {};
        portal.purchaseId = data.purchase_id || null;
        portal.purchase = (data.purchases || []).filter(function (p) { return p.id === portal.purchaseId; })[0] || null;
        fillClient(portal.client);
        showState(data.state || "invalid");
        document.dispatchEvent(new CustomEvent("portal:ready", { detail: data }));
      })
      .catch(function (err) {
        console.error("Say When portal:", err);
        showState("error");
      });
  }

  document.addEventListener(
    "submit",
    function (event) {
      var form = event.target;
      if (!form || form.getAttribute("data-portal-form") !== "lost-link") return;
      event.preventDefault();
      event.stopPropagation();

      var input = form.querySelector('[name="email"], input[type="email"]');
      var email = input ? input.value.trim() : "";
      var block = form.parentElement;
      var done = block && block.querySelector(".w-form-done");
      var fail = block && block.querySelector(".w-form-fail");
      var button = form.querySelector('[type="submit"]');
      if (button) button.disabled = true;

      callFunction("send-link", { email: email })
        .then(function () {
          form.style.display = "none";
          if (done) done.style.display = "block";
        })
        .catch(function (err) {
          console.error("Say When portal:", err);
          if (fail) fail.style.display = "block";
          if (button) button.disabled = false;
        });
    },
    true
  );


  /* ---------- form definitions ---------- */
  function q(t, k, l, o) { o = o || {}; o.t = t; o.k = k; o.l = l; return o; }
  var YN = ["Yes", "No"];
  var CARD_FEATURES = ["Name", "Pronouns", "Title", "Department", "Office Phone", "Cell Phone", "Email address", "Website", "Street Address / maps link", "Social Media handles (1-3)", "Slogan/Motto/Closing Phrase", "Meeting Link", "Disclaimer text", "Headshot or photo", "Appointment reminder", "QR code"];

  var WEB = [
    { id: "web-technical", title: "Technical", steps: [
      { q: [
        q("select", "web-domain", "Domain", { o: ["I own my domain and have access to it", "I own my domain but don't have access", "I have picked a domain, but not purchased it", "I want you to handle the domain for me"] }),
        q("url", "web-domain-link", "If you own a domain, please add the link here", { opt: 1 }),
        q("text", "web-domain-provider", "If you own a domain, please list your provider", { opt: 1 })
      ] },
      { q: [q("long", "web-seats", "You get 3 user seats for editing the site. For each person you'd like to add, list their email below:", { opt: 1 })] },
      { q: [
        q("check", "web-visitor-actions", "What should visitors do on your site?", { o: ["Buy", "Book", "Contact you", "Join your newsletter", "Donate", "Download something"] }),
        q("text", "web-visitor-other", "Something else?", { x: "Anything visitors should do that isn't listed above", opt: 1 })
      ] }
    ] },
    { id: "web-goals", title: "Goals", steps: [
      { q: [
        q("select", "web-top-audience", "Who will be using the website the most often?", { o: ["Primary Audience", "Secondary Audience", "Tertiary Audience"] }),
        q("long", "web-first-actions", "What do you think they will do first? Then what?")
      ] },
      { q: [
        q("text", "web-feeling", "How do you want people to feel when they arrive? Try using 1-2 adjectives"),
        q("check", "web-contact", "How would you like people to be able to get in touch? Check all that apply", { o: ["A contact form", "Phone number", "Email address", "Physical address", "Subscribe to mailing list"] })
      ] },
      { q: [
        q("long", "web-important", "What's the most important thing that could happen on your website?"),
        q("text", "web-must-do", "What 3 things do people absolutely have to be able to do on your website?")
      ] },
      { q: [q("long", "web-impression", "What's a lasting impression you hope to give people?")] }
    ] },
    { id: "web-messaging", title: "Messaging", steps: [
      { h: "Messaging", q: [
        q("long", "web-about", "Write 2-3 sentences that explain your brand in simple terms. This is NOT the mission statement, vision statement, or other thing. It's for search engines, people, and bots. Rely on keywords and keep it easy to understand. Plain language is best."),
        q("long", "web-avoid", "Are there any keywords or phrases common among your competitors that you'd like to avoid? (optional)", { opt: 1 })
      ] },
      { h: "Messaging, continued", q: [
        q("long", "web-outcomes", "What happens for your audience after they work with you? What outcomes do people tend to see?"),
        q("long", "web-why-you", "Why do people choose your brand over others? Take a guess. What are you doing that's better?")
      ] }
    ] },
    { id: "web-content", title: "Content", steps: [
      { h: "Products / Services (optional)", p: "Add a description for each product and service as you'd like it to appear on the site. Or, share a link to a spreadsheet for more items.", q: [
        q("url", "web-products-link", "Link to a spreadsheet of products or services", { opt: 1 }),
        q("long", "web-product-1", "Product or Service Description 1", { opt: 1 }),
        q("long", "web-product-2", "Product or Service Description 2", { opt: 1 }),
        q("long", "web-product-3", "Product or Service Description 3", { opt: 1 })
      ] },
      { h: "Reviews (optional)", p: "Add a quote, review, or testimonial as you'd like it to appear on the site. Or, share a link to a spreadsheet for more items.", q: [
        q("url", "web-reviews-link", "Link to a spreadsheet of reviews", { opt: 1 }),
        q("long", "web-review-1", "Review 1", { opt: 1 }),
        q("long", "web-review-2", "Review 2", { opt: 1 }),
        q("long", "web-review-3", "Review 3", { opt: 1 })
      ] },
      { h: "Bios (optional)", p: "Share a few bios below for anyone who should be listed on the site. Or, share a link to a spreadsheet for larger teams.", q: [
        q("url", "web-bios-link", "Link to a spreadsheet of bios", { opt: 1 }),
        q("text", "web-bio-name-1", "Staff Name & Title 1", { opt: 1 }),
        q("long", "web-bio-1", "Staff Bio 1", { opt: 1 }),
        q("text", "web-bio-name-2", "Staff Name & Title 2", { opt: 1 }),
        q("long", "web-bio-2", "Staff Bio 2", { opt: 1 }),
        q("text", "web-bio-name-3", "Staff Name & Title 3", { opt: 1 }),
        q("long", "web-bio-3", "Staff Bio 3", { opt: 1 })
      ] },
      { h: "Frequently Asked Questions (optional)", p: "For SEO purposes, an FAQ section is always recommended. It helps boost your keyword usage, and it's ultra clear and kind. Or, share a link to a spreadsheet for more items.", q: [
        q("url", "web-faq-link", "Link to a spreadsheet of FAQs", { opt: 1 }),
        q("text", "web-faq-q1", "FAQ Question 1", { opt: 1 }), q("long", "web-faq-a1", "FAQ Answer 1", { opt: 1 }),
        q("text", "web-faq-q2", "FAQ Question 2", { opt: 1 }), q("long", "web-faq-a2", "FAQ Answer 2", { opt: 1 }),
        q("text", "web-faq-q3", "FAQ Question 3", { opt: 1 }), q("long", "web-faq-a3", "FAQ Answer 3", { opt: 1 }),
        q("text", "web-faq-q4", "FAQ Question 4", { opt: 1 }), q("long", "web-faq-a4", "FAQ Answer 4", { opt: 1 })
      ] }
    ] }
  ];

  function addon(title, qs, unit) {
    return { title: title, sub: "Add-on form", unit: unit, sections: [{ id: null, title: title, single: true, steps: [{ q: qs }] }] };
  }
  var SIG_FEATURES = CARD_FEATURES.filter(function (f) { return f !== "Headshot or photo"; }).map(function (f) { return f === "Social Media handles (1-3)" ? "Social Media Links (1-3)" : f; });
  var FORMS = {
    website: { title: "Website Foundations", sub: "Workbook", sections: WEB },
    "addon-extra-logo-options": addon("Extra Logo Option", [
      q("long", "eo-explore", "What should this logo option explore that your Brand Foundations answers don't already cover?", { each: 1 }),
      q("long", "eo-inspiration", "Are there any inspiration images you'd like to share?", { x: "Add links to images or a shared folder.", opt: 1 }),
      q("long", "eo-details", "Are there any other details you'd like to share?", { opt: 1 })
    ], "Logo option"),
    "addon-sub-brands": addon("Sub-Brand Design", [
      q("text", "sb-name", "Sub-brand name", { each: 1 }),
      q("long", "sb-about", "What is it, and who is it for?", { each: 1 }),
      q("long", "sb-notes", "Anything you'd like me to know?", { opt: 1 })
    ], "Sub-brand"),
    "addon-brand-messaging": addon("Brand Messaging & Voice Guide", [
      q("long", "bm-remember", "What are the 3 things you most want people to remember about you?"),
      q("text", "bm-never", "3 words your brand should never sound like"),
      q("url", "bm-voice", "Writing that sounds like you, or a brand whose voice you admire", { opt: 1 }),
      q("long", "bm-phrases", "Taglines, phrases, or words you already use", { opt: 1 })
    ]),
    "addon-website-copywriting": addon("Website Copywriting", [
      q("long", "wc-pages", "Which pages need copy?", { x: "List one page per line, up to the number you purchased. Add links to any content you'd like each page to include." }),
      q("url", "wc-current", "Link to your current site or any existing copy", { opt: 1 }),
      q("select", "wc-level", "Preferred reading level", { o: ["Youth (kids & teens)", "Everyday (general public, grade 6-8)", "Professional (business readers, grade 9-12)", "Expert (industry terms welcome)"] }),
      q("long", "wc-terms", "Search terms you'd like to be found for", { x: "Not sure what to list? Take a look at a few competitor sites. What words and phrases start to stand out?" }),
      q("long", "wc-avoid", "Words or phrases to avoid", { x: "What words tend to mislead your audience or cause confusion?" })
    ]),
    "addon-additional-pages": addon("Additional Website Pages", [
      q("long", "ap-pages", "For each extra page: its name and what it's for", { x: "One per line" }),
      q("select", "ap-copy", "Who's providing the copy?", { o: ["I'll provide it", "I want Hannah to do my Website Copywriting", "Reuse content from my current site"] }),
      q("url", "ap-link", "Link to content or example pages", { opt: 1 })
    ]),
    "addon-booking-integration": addon("Booking Integration", [
      q("select", "bk-tool", "Which booking tool do you use?", { o: ["Calendly", "Acuity", "Square", "Cal.com", "HoneyBook", "Dubsado", "Other", "I need a recommendation"] }),
      q("yn", "bk-ready", "Is your account already set up with services and availability?"),
      q("url", "bk-link", "Your booking link", { opt: 1 })
    ]),
    "addon-seo-analytics": addon("GA4 + Search Console Setup", [
      q("yn", "ga-has", "Do you already have Google Analytics?"),
      q("yn", "gsc-has", "Do you already have Google Search Console?"),
      q("text", "ga-email", "Google account email that should own these")
    ]),
    "addon-blog": addon("Blog", [
      q("yn", "bl-have", "Do you already have a blog?"),
      q("url", "bl-link", "Share a link if yes", { opt: 1, show: ["bl-have", "Yes"] }),
      q("check", "bl-features", "What features would you like me to include in your new blog?", { o: ["#tags for search / filter / sort", "Authored By label", "File downloads", "Time to read article", "Progress fill bar (top or bottom)", "Sponsored ad spots"] }),
      q("select", "bl-authors", "Who will write posts?", { o: ["Just me", "A few authors", "Guest authors too"] }),
      q("long", "bl-categories", "Categories to start with", { x: "What #tags would you like to use? These might also be keywords you wish to rank for.", opt: 1 }),
      q("text", "bl-migrate", "Should existing posts move over? About how many?", { opt: 1 })
    ]),
    "addon-ecommerce": addon("eCommerce", [
      q("text", "ec-sell", "What do you sell?"),
      q("yn", "ec-shop", "Do you currently have a shop online?"),
      q("url", "ec-link", "Share a link if yes", { opt: 1, show: ["ec-shop", "Yes"] }),
      q("check", "ec-fulfill", "How will orders be fulfilled?", { o: ["Shipping", "Local pickup", "Digital download", "Service / appointment", "Print on Demand service"] }),
      q("select", "ec-pay", "How do you take payments?", { o: ["Stripe", "PayPal", "Square", "Not set up yet"] }),
      q("long", "ec-products", "List each product with a description, price, and link to an image. Or, add a link to a spreadsheet or document where this information already lives."),
      q("long", "ec-variants", "Do any products have variants?", { x: "Sizes, colors, etc.", opt: 1 })
    ]),
    "addon-newsletter-integration": addon("Newsletter Integration", [
      q("yn", "nl-running", "Do you currently have a newsletter running?"),
      q("text", "nl-platform", "Which platform do you use, or which have you chosen?", { x: "If you're not sure, consider Kit, Flodesk, Beehiiv, Ghost, Mailchimp, or HubSpot.", opt: 1 }),
      q("check", "nl-where", "Where should the signup form appear?", { o: ["Footer", "Pop-up", "Its own page", "End of blog posts"] }),
      q("yn", "nl-freebie", "Will you offer a freebie for signing up?", { opt: 1 }),
      q("long", "nl-thanks", "What would you like to include on a 'Thank You' page?", { x: "This is where people are redirected after completing the signup.", opt: 1 })
    ]),
    "addon-lead-magnet": addon("Lead Magnet Design", [
      q("select", "lm-type", "What kind of lead magnet?", { o: ["Checklist", "Guide / eBook", "Worksheet", "Template", "Workbook", "Other"], each: 1 }),
      q("text", "lm-title", "Title and topic", { each: 1 }),
      q("yn", "lm-existing", "Do you have existing materials or copy you'd like me to use?", { each: 1 }),
      q("long", "lm-draft", "Please share or include a link to your draft or outline", { opt: 1, each: 1, show: ["lm-existing", "Yes"] }),
      q("select", "lm-format", "How would you like to receive this file?", { o: ["Printable PDF", "Digital Form Fillable or Clickable PDF", "Canva File + Link"], each: 1 })
    ], "Lead magnet"),
    "addon-newsletter-template": addon("Email Newsletter Template", [
      q("select", "nt-platform", "Which email platform do you prefer?", { o: ["Kit", "Mailchimp", "Beehiiv", "Flodesk", "Klaviyo", "HubSpot", "Other"] }),
      q("text", "nt-other", "If other, please share which", { opt: 1, show: ["nt-platform", "Other"] }),
      q("select", "nt-count", "How many newsletters do you have?", { o: ["1", "2", "3", "4", "5", "6"] }),
      q("select", "nt-freq", "How often would you like to send this newsletter?", { o: ["Daily", "Weekly", "Bi-Weekly", "Monthly", "Bi-Monthly", "Quarterly"], each: 1 }),
      q("check", "nt-sections", "Consider what sort of sections the newsletter might include. Choose all that appeal to you:", { o: ["Featured article", "Recent posts", "Product/Service spotlight", "Events", "Testimonials", "Stories from your audience", "Stories from your brand", "A recommendation", "Behind the scenes", "An interview", "Candid photos", "A supporting attachment or downloadable"], each: 1 }),
      q("url", "nt-inspo", "Any inspiration you'd like to share? Perhaps a newsletter you like the look or sound of?", { opt: 1, each: 1 })
    ], "Newsletter template"),
    "addon-business-cards": addon("Business Card Template", [
      q("check", "bc-features", "What features would you like to include?", { o: CARD_FEATURES }),
      q("long", "bc-shared", "Please share details for the bits that appear on every person's card.", { opt: 1, echo: "bc-features" }),
      q("long", "bc-people", "Names, titles, and info for each person who needs a card", { x: "Or link to a spreadsheet", opt: 1 }),
      q("select", "bc-printer", "Do you have a preferred printer?", { o: ["Moo", "Jukebox", "Local printer", "No"], opt: 1 })
    ]),
    "addon-email-signatures": addon("Email Signature Template", [
      q("select", "es-app", "Which email app do you use?", { o: ["Gmail", "Outlook", "Apple Mail", "Other"] }),
      q("select", "es-format", "Signature format", { o: ["HTML (plain styling - clickable links)", "PNG (brand styling - no clickable links)", "Both HTML + PNG (+$50, invoiced separately)"], hide: ["es-app", "Outlook", [0, 2]], x: "Outlook supports PNG signatures only." }),
      q("check", "es-features", "What features would you like to include?", { o: SIG_FEATURES }),
      q("long", "es-people", "Names, titles, and info for each person who needs a signature", { x: "Or link to a spreadsheet", opt: 1 }),
      q("yn", "es-headshot", "Include a headshot?", { opt: 1 }),
      q("text", "es-count", "How many people need a signature?", { opt: 1 })
    ]),
    "addon-social-media-kit": addon("Social Media Kit", [
      q("check", "sm-platforms", "You may choose up to 3 platforms. Which would you like templates for?", { o: ["Instagram", "Facebook", "LinkedIn", "TikTok", "Pinterest", "YouTube", "Threads"], max: 3 }),
      q("yn", "sm-canva", "Would you like these made in Canva?"),
      q("text", "sm-canva-email", "Canva account email to share with", { opt: 1, show: ["sm-canva", "Yes"] }),
      q("check", "sm-posts", "What kinds of posts do you (or will you) make most?", { o: ["Quotes", "Announcements", "Promos / sales", "Carousels", "Stories", "Profile & cover images"] })
    ]),
    "addon-presentation-templates": addon("Presentation Templates", [
      q("select", "pt-software", "Which software do you prefer?", { o: ["PowerPoint", "Keynote", "Google Slides", "Canva"] }),
      q("text", "pt-link", "Share a link to the presentation you'd like to be re-designed. You may share multiple smaller presentations, or one large deck. The limit is 100 slides in total.", { each: 1 }),
      q("text", "pt-title", "What's the title of the presentation?", { opt: 1, each: 1 }),
      q("long", "pt-purpose", "Write 1-2 sentences describing the purpose of the presentation.", { opt: 1, each: 1 }),
      q("long", "pt-cta", "What is the final call to action?", { x: "ex. Book now; send questions to info@email.com; take a specific action; thank you", opt: 1, each: 1 })
    ], "Presentation")
  };

  /* Repeats each-questions once per unit bought (keys get -2, -3... after the first). */
  function expand(cfg, n) {
    if (!cfg.unit) return cfg;
    var qs = cfg.sections[0].steps[0].q, out = [], i = 0;
    while (i < qs.length) {
      if (!qs[i].each) { out.push(qs[i]); i++; continue; }
      var group = [];
      while (i < qs.length && qs[i].each) group.push(qs[i++]);
      var keys = group.map(function (x) { return x.k; });
      for (var u = 1; u <= n; u++) {
        var sfx = u === 1 ? "" : "-" + u;
        if (n > 1) out.push({ t: "head", l: cfg.unit + " " + u });
        group.forEach(function (x) {
          var c = {};
          Object.keys(x).forEach(function (k) { c[k] = x[k]; });
          c.k = x.k + sfx;
          if (x.show && keys.indexOf(x.show[0]) > -1) c.show = [x.show[0] + sfx, x.show[1]];
          out.push(c);
        });
      }
    }
    return { title: cfg.title, sub: cfg.sub, sections: [{ id: null, title: cfg.title, single: true, steps: [{ q: out }] }] };
  }
  var SPACER = '<div data-wf--spacer--variant="base" class="spacer"></div>';

  /* ---------- form rendering ---------- */
  function field(x) {
    if (x.t === "head") return '<div class="portal_style-h4">' + esc(x.l) + "</div>";
    var id = x.k, req = x.opt ? "" : " required";
    var a = ' id="' + id + '" name="' + id + '" data-name="' + id + '"' + req;
    var cond = (x.show ? ' data-show="' + esc(x.show.join("|")) + '"' : "") + (x.hide ? ' data-hide-opts="' + esc(x.hide[0] + "|" + x.hide[1] + "|" + x.hide[2].join(",")) + '"' : "") + (x.max ? ' data-max="' + x.max + '"' : "");
    var h = '<div class="data-step-question"' + cond + '><div class="form_label">' + esc(x.l) + "</div>";
    if (x.x) h += '<div class="form_label helper">' + esc(x.x) + "</div>";
    if (x.echo) h += '<div class="form_label helper" data-echo="' + esc(x.echo) + '"></div>';
    if (x.t === "long") h += '<textarea class="form_input is-text-area w-input" maxlength="5000"' + a + ' autocorrect="on" spellcheck="true"></textarea>';
    else if (x.t === "text" || x.t === "url") h += '<input class="form_input w-input" maxlength="256" type="' + (x.t === "url" ? "url" : "text") + '" placeholder="' + (x.t === "url" ? "https://" : "") + '"' + a + ' autocorrect="on" spellcheck="true">';
    else if (x.t === "select") {
      h += '<select class="dropdown-field w-select"' + a + '><option value="">Select one</option>';
      x.o.forEach(function (o) { h += '<option value="' + esc(o) + '">' + esc(o) + "</option>"; });
      h += "</select>";
    } else if (x.t === "check") {
      h += '<div class="checkbox-group">';
      x.o.forEach(function (o, i) {
        var cid = id + "-" + (i + 1);
        h += '<label class="w-checkbox foundations_checkbox-field"><input type="checkbox" id="' + cid + '" name="' + cid + '" data-name="' + esc(o) + '" class="w-checkbox-input foundations_checkbox"><span class="foundations_checkbox-label w-form-label" for="' + cid + '">' + esc(o) + "</span></label>";
      });
      h += "</div>";
    } else if (x.t === "yn") {
      h += '<div class="checkbox-group">';
      YN.forEach(function (o) {
        h += '<label class="w-radio foundations_checkbox-field"><input type="radio" name="' + id + '" value="' + o + '" class="radio-button"' + (x.opt ? "" : " required") + '><span class="foundations_checkbox-label w-form-label">' + o + "</span></label>";
      });
      h += "</div>";
    }
    return h + "</div>";
  }

  function stepNav(back, next) {
    return '<div class="step-nav">' +
      (back ? '<a role="button" data-wb-back href="#" class="button btn-back w-button">Back</a>' : "") +
      (next ? '<a role="button" data-wb-next href="#" class="button btn-next w-button">Next</a>' : "") + "</div>";
  }
  var ACTIONS = SPACER + '<div class="flex-horizontal-1rem"><a role="button" data-wb-finish href="#" class="button w-button">Submit</a><a role="button" data-wb-download href="#" class="button is-secondary">Download a PDF</a></div><div data-save-status class="portal_style-paragraph"></div>' + SPACER;

  function sectionHtml(s, id, multi, lastSec) {
    var h = '<div data-section="' + (s.id || id) + '" class="data-section is-hidden">';
    if (!s.single) {
      h += '<div class="data-section-header"><div class="progress-bar-wrapper"><div aria-live="polite" data-wb-count class="wb-step-count"></div><div class="step-progress-wrap"><div data-wb-fill class="step-progress-fill"></div></div></div><h2 class="portal_style-h2">' + esc(s.title) + "</h2></div>";
    }
    h += '<div class="data-section-content">';
    s.steps.forEach(function (st, i) {
      var last = lastSec && i === s.steps.length - 1;
      h += '<div data-wb-step="' + (i + 1) + '" class="data-step is-hidden">';
      if (st.h) h += '<div class="portal_style-h3">' + esc(st.h) + "</div>";
      if (st.p) h += '<div class="portal_style-paragraph">' + esc(st.p) + "</div>";
      st.q.forEach(function (x) { h += field(x); });
      if (last) h += ACTIONS;
      if (multi) h += stepNav(true, true);
      h += "</div>";
    });
    return h + "</div></div>";
  }

  function panelHtml(id, cfg) {
    var multi = cfg.sections.length > 1 || cfg.sections[0].steps.length > 1;
    var nav = "";
    if (multi) {
      nav = '<div class="portal_nav-list"><h3 class="portal_style-eyebrow">SECTIONS</h3>';
      cfg.sections.forEach(function (s) {
        nav += '<div class="portal_nav-list-item"><div class="portal_style-nav-item-percent" data-progress="' + s.id + '">0%</div><div class="portal_style-nav-item" data-nav="' + s.id + '">' + esc(s.title) + "</div></div>";
      });
      nav += "</div>";
    }
    var h = '<h2 class="portal_style-h1">' + esc(cfg.title) + '</h2><div class="layout_app-content"><div class="layout_app-grid">' + nav +
      '<div class="layout_foundations-wrap"><div class="w-form" data-portal-form="' + id + '"><form aria-label="' + esc(cfg.title) + '">';
    cfg.sections.forEach(function (s, i) { h += sectionHtml(s, id, multi, i === cfg.sections.length - 1); });
    return h + "</form></div></div></div></div>";
  }

  /* ---------- save, restore, finish ---------- */
  var F = {};
  var ORDER = [];
  var P = {};
  var hydrating = false;
  var timer = null;
  var chain = Promise.resolve();
  var finishing = {};
  var built = false;

  function setStatus(f, msg) {
    if (f.quiet && /^(Saving|Saved|Last saved)/.test(msg)) return;
    f.root.querySelectorAll("[data-save-status]").forEach(function (el) { el.textContent = msg; });
  }
  function fmt(iso) {
    return new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }
  function fields(root) {
    return [].slice.call(root.querySelectorAll("input, textarea, select")).filter(function (el) {
      var t = (el.type || "").toLowerCase();
      return t !== "submit" && t !== "hidden" && t !== "button";
    });
  }
  function key(el) { return el.id || el.name; }
  function metaKey(f) { return f.id === "workbook" ? "_meta" : "_meta:" + f.id; }

  function collect(sec) {
    var data = {};
    var checked = [];
    fields(sec).forEach(function (el) {
      var t = (el.type || "").toLowerCase();
      var k = key(el);
      if (!k || el.disabled) return;
      if (t === "checkbox") {
        if (el.checked) checked.push(k);
      } else if (t === "radio") {
        if (el.checked) data[el.name] = el.value;
      } else if (el.value.trim()) {
        data[k] = el.value;
      }
    });
    if (checked.length) data.__checked = checked;
    return data;
  }

  function populate(f, answers) {
    hydrating = true;
    f.sections.forEach(function (s) {
      var d = answers[s.id];
      if (!d) return;
      fields(s.el).forEach(function (el) {
        var t = (el.type || "").toLowerCase();
        var k = key(el);
        if (t === "checkbox") {
          el.checked = (d.__checked || []).indexOf(k) > -1;
          var box = el.parentElement && el.parentElement.querySelector(".w-checkbox-input");
          if (box && box !== el) box.classList.toggle("w--redirected-checked", el.checked);
        } else if (t === "radio") {
          el.checked = d[el.name] === el.value;
        } else if (typeof d[k] === "string") {
          el.value = d[k];
        }
        var ev = t === "checkbox" || t === "radio" || el.tagName === "SELECT" ? "change" : "input";
        el.dispatchEvent(new Event(ev, { bubbles: true }));
      });
    });
    hydrating = false;
    f.snap = {};
    f.sections.forEach(function (s) { f.snap[s.id] = JSON.stringify(collect(s.el)); });
  }

  function saveDirty(keepalive) {
    if (!portal.token || hydrating) return Promise.resolve(true);
    chain = chain.then(function () {
      var all = [];
      ORDER.forEach(function (id) {
        var f = F[id];
        var jobs = [];
        f.sections.forEach(function (s) {
          var data = collect(s.el);
          var str = JSON.stringify(data);
          if (f.snap[s.id] === str) return;
          jobs.push(
            callFunction("save-answers", { token: portal.token, purchase_id: portal.purchaseId, form: f.id, section_id: s.id, data: data }, keepalive).then(function () {
              f.snap[s.id] = str;
              portal.answers[s.id] = data;
            })
          );
        });
        if (!jobs.length) return;
        setStatus(f, "Saving...");
        all.push(
          Promise.all(jobs)
            .then(function () { setStatus(f, "Saved " + fmt(new Date().toISOString())); return true; })
            .catch(function (err) {
              console.error("Say When portal:", err);
              setStatus(f, "Couldn't save. We'll try again.");
              return false;
            })
        );
      });
      return Promise.all(all).then(function (r) { return r.every(Boolean); });
    });
    return chain;
  }

  function schedule(e) {
    if (hydrating || !portal.token) return;
    var wrap = e.target.closest && e.target.closest("[data-portal-form]");
    if (!wrap || wrap.getAttribute("data-portal-form") === "lost-link") return;
    clearTimeout(timer);
    timer = setTimeout(function () { saveDirty(); }, SAVE_DELAY);
  }
  document.addEventListener("input", schedule);
  document.addEventListener("change", schedule);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") saveDirty(true);
  });
  window.addEventListener("pagehide", function () { saveDirty(true); });
  window.addEventListener("online", function () { saveDirty(); });

  function itemsOf(f) { return f.items ? f.items() : walk(f); }

  function finishForm(f) {
    if (finishing[f.id]) return;
    finishing[f.id] = true;
    setStatus(f, "Sending...");
    (f.wait ? f.wait() : Promise.resolve())
      .then(function () { return saveDirty(); })
      .then(function (ok) {
        if (!ok) throw new Error("save failed");
        return pdfBase64(f).catch(function () { return ""; });
      })
      .then(function (pdf) {
        var body = { token: portal.token, purchase_id: portal.purchaseId, form: f.id, finish: true, qa: toMarkdown(itemsOf(f)) };
        if (pdf) body.pdf = pdf;
        return callFunction("save-answers", body);
      })
      .then(function (r) {
        portal.answers[metaKey(f)] = { submittedAt: r.submittedAt };
        setStatus(f, "Sent " + fmt(r.submittedAt) + ". Thank you!");
      })
      .catch(function () { setStatus(f, "Couldn't send. Please try again."); })
      .then(function () { finishing[f.id] = false; });
  }

  /* ---------- step engine (one per form) ---------- */
  function fixUrl(f) {
    var v = f.value.trim();
    if (v && !/^https?:\/\//i.test(v)) f.value = "https://" + v;
  }

  function engine(f) {
    var root = f.root;
    root.querySelectorAll("select").forEach(function (sel) {
      if ([].some.call(sel.options, function (o) { return o.value === ""; })) return;
      var ph = new Option("Select one", "");
      ph.disabled = true;
      sel.insertBefore(ph, sel.firstChild);
      sel.selectedIndex = 0;
    });
    var navItems = {};
    root.querySelectorAll("[data-nav]").forEach(function (n) { navItems[n.getAttribute("data-nav")] = n; });
    f.sections = [].slice.call(root.querySelectorAll("[data-section]")).map(function (el) {
      var id = el.getAttribute("data-section");
      var h = el.querySelector("h2");
      return { el: el, id: id, title: navItems[id] ? navItems[id].textContent.trim() : h ? h.textContent.trim() : id, steps: [].slice.call(el.querySelectorAll("[data-wb-step]")) };
    });
    var sections = f.sections;
    var withBack = root.querySelector(".step-nav [data-wb-back]");
    var template = f.id === "workbook" ? (withBack ? withBack.closest(".step-nav") : document.querySelector(".step-nav")) : null;

    sections.forEach(function (s, si) {
      s.steps.forEach(function (step, ti) {
        var nav = step.querySelector(".step-nav");
        if (!nav && template) { nav = template.cloneNode(true); step.appendChild(nav); }
        if (!nav) return;
        var back = nav.querySelector("[data-wb-back]");
        var next = nav.querySelector("[data-wb-next]");
        var firstOverall = si === 0 && ti === 0;
        var lastInSection = ti === s.steps.length - 1;
        var lastOverall = si === sections.length - 1 && lastInSection;
        if (back) back.classList.toggle(HIDDEN, firstOverall);
        if (next) {
          next.classList.toggle(HIDDEN, lastOverall);
          if (lastInSection && !lastOverall) next.textContent = "Next: " + sections[si + 1].title;
          else if (!lastInSection) next.textContent = "Next";
        }
      });
    });

    var cur = { s: 0, t: 0 };
    function show(si, ti, scroll) {
      sections.forEach(function (s, i) {
        s.el.classList.toggle(HIDDEN, i !== si);
        s.steps.forEach(function (step, j) { step.classList.toggle(HIDDEN, !(i === si && j === ti)); });
      });
      cur = { s: si, t: ti };
      var s = sections[si];
      var n = s.steps.length || 1;
      s.el.querySelectorAll("[data-wb-count]").forEach(function (el) { el.textContent = "Step " + (ti + 1) + " of " + n; });
      s.el.querySelectorAll("[data-wb-fill]").forEach(function (el) { el.style.width = ((ti + 1) / n) * 100 + "%"; });
      Object.keys(navItems).forEach(function (id) {
        var on = id === s.id;
        navItems[id].classList.toggle("is-active", on);
        var row = navItems[id].closest(".portal_nav-list-item");
        if (row) row.classList.toggle("is-active", on);
      });
      if (scroll) s.el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    function go(dir) {
      var s = sections[cur.s];
      var t = cur.t + dir;
      if (t >= 0 && t < s.steps.length) return show(cur.s, t, true);
      var si = cur.s + dir;
      if (si < 0 || si >= sections.length) return;
      show(si, dir > 0 ? 0 : Math.max(sections[si].steps.length - 1, 0), true);
    }

    function units(sec) {
      var list = [];
      var byKey = [];
      sec.querySelectorAll("input, textarea, select").forEach(function (el) {
        var type = (el.type || "").toLowerCase();
        if (type === "submit" || type === "hidden" || type === "button" || el.disabled) return;
        var k;
        if (type === "radio") k = "r:" + el.name;
        else if (type === "checkbox") k = el.closest(".checkbox-group") || (el.closest(".w-checkbox") || el).parentElement;
        else k = el;
        var i = byKey.indexOf(k);
        if (i === -1) { byKey.push(k); list.push({ key: k, required: el.required }); }
        else if (el.required) list[i].required = true;
      });
      var required = list.filter(function (u) { return u.required; });
      return (required.length ? required : list).map(function (u) { return u.key; });
    }
    function answered(sec, k) {
      if (typeof k === "string") return !!sec.querySelector('input[type="radio"][name="' + k.slice(2) + '"]:checked');
      if (k.tagName === "INPUT" || k.tagName === "TEXTAREA" || k.tagName === "SELECT") return !!k.value.trim();
      return !!k.querySelector('input[type="checkbox"]:checked');
    }
    function check(scope) {
      var els = scope.querySelectorAll("input, textarea, select");
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (el.type === "url") fixUrl(el);
        if (!el.checkValidity()) { el.reportValidity(); el.focus(); return el; }
      }
      return null;
    }
    f.validStep = function () { return !check(sections[cur.s].steps[cur.t]); };
    f.firstInvalid = function () {
      for (var si = 0; si < sections.length; si++) {
        for (var ti = 0; ti < sections[si].steps.length; ti++) {
          var step = sections[si].steps[ti];
          var bad = [].slice.call(step.querySelectorAll("input, textarea, select")).filter(function (el) {
            if (el.type === "url") fixUrl(el);
            return !el.checkValidity();
          })[0];
          if (bad) { show(si, ti, true); bad.reportValidity(); bad.focus(); return true; }
        }
      }
      return false;
    };
    f.go = go;
    f.jump = function (id) {
      for (var i = 0; i < sections.length; i++) if (sections[i].id === id) return show(i, 0, true);
    };
    f.update = function () {
      sections.forEach(function (s) {
        var all = units(s.el);
        var done = all.filter(function (k) { return answered(s.el, k); }).length;
        var pct = all.length ? Math.round((done / all.length) * 100) : 0;
        root.querySelectorAll('[data-progress="' + s.id + '"]').forEach(function (el) { el.textContent = pct + "%"; });
        if (navItems[s.id]) {
          var row = navItems[s.id].closest(".portal_nav-list-item") || navItems[s.id];
          row.classList.toggle("is-done", pct === 100);
        }
      });
      if (f.id === "workbook") {
        var summary = sections.filter(function (s) { return s.id === "summary"; })[0];
        if (summary) {
          var fs = [].slice.call(summary.el.querySelectorAll("textarea, input[type=text]"));
          var ready = fs.length && fs.every(function (x) { return x.value.trim(); });
          root.querySelectorAll("[data-wb-finish]").forEach(function (b) { b.classList.toggle(HIDDEN, !ready); });
        }
      }
    };

    var wrap = root.querySelector("[data-portal-form]");
    var form = wrap && (wrap.tagName === "FORM" ? wrap : wrap.querySelector("form"));
    if (form) {
      form.querySelectorAll('input[type="text"], textarea').forEach(function (el) {
        el.setAttribute("autocorrect", "on");
        el.spellcheck = true;
      });
      form.addEventListener("submit", function (e) { e.preventDefault(); e.stopPropagation(); }, true);
      form.querySelectorAll('input[type="submit"]').forEach(function (b) { b.classList.add(HIDDEN); });
      form.addEventListener("input", f.update);
      form.addEventListener("change", f.update);
      form.addEventListener("blur", function (e) { if (e.target.type === "url") fixUrl(e.target); }, true);
    }
    logic(root);
    show(0, 0, false);
    f.update();
  }

  /* Show-if questions, hidden dropdown options, echo of picks, max checkboxes. */
  function valueOf(root, k) {
    var el = root.querySelector('[name="' + k + '"]:checked') || root.querySelector('#' + CSS.escape(k));
    return el ? el.value : "";
  }
  function logic(root) {
    var shows = [].slice.call(root.querySelectorAll("[data-show]"));
    var hides = [].slice.call(root.querySelectorAll("[data-hide-opts]"));
    var echoes = [].slice.call(root.querySelectorAll("[data-echo]"));
    var maxes = [].slice.call(root.querySelectorAll("[data-max]"));
    if (!shows.length && !hides.length && !echoes.length && !maxes.length) return;
    function run() {
      shows.forEach(function (w) {
        var c = w.getAttribute("data-show").split("|");
        var on = valueOf(root, c[0]) === c[1];
        w.classList.toggle(HIDDEN, !on);
        w.querySelectorAll("input, textarea, select").forEach(function (el) { el.disabled = !on; });
      });
      hides.forEach(function (w) {
        var c = w.getAttribute("data-hide-opts").split("|");
        var off = valueOf(root, c[0]) === c[1];
        var idx = c[2].split(",").map(Number);
        var sel = w.querySelector("select");
        var real = [].filter.call(sel.options, function (o) { return o.value !== ""; });
        real.forEach(function (o, i) {
          var gone = off && idx.indexOf(i) > -1;
          o.hidden = gone;
          o.disabled = gone;
          if (gone && o.selected) sel.value = "";
        });
      });
      echoes.forEach(function (e) {
        var grp = root.querySelector('[id^="' + e.getAttribute("data-echo") + '-"]');
        var box = grp && grp.closest(".checkbox-group");
        var picked = box ? [].filter.call(box.querySelectorAll("input:checked"), function (c) { return true; }).map(function (c) { return c.getAttribute("data-name"); }) : [];
        e.textContent = picked.length ? "You picked: " + picked.join(", ") : "";
      });
      maxes.forEach(function (w) {
        var max = +w.getAttribute("data-max");
        var boxes = [].slice.call(w.querySelectorAll('input[type="checkbox"]'));
        var full = boxes.filter(function (b) { return b.checked; }).length >= max;
        boxes.forEach(function (b) {
          b.disabled = full && !b.checked;
          var lab = b.closest("label");
          if (lab) lab.style.opacity = b.disabled ? "0.4" : "";
        });
      });
    }
    root.addEventListener("change", run);
    root.addEventListener("portal:logic", run);
    run();
  }

  document.addEventListener(
    "click",
    function (e) {
      var el = e.target.closest && e.target.closest("[data-wb-next], [data-wb-back], [data-wb-finish], [data-wb-download], .portal_nav-list-item, [data-nav]");
      if (!el) return;
      var panel = el.closest("[data-panel]");
      var f = panel && F[panel.getAttribute("data-panel")];
      if (!f) return;
      if (el.hasAttribute("data-wb-download")) return;
      e.preventDefault();
      if (el.hasAttribute("data-wb-finish")) {
        if (f.id !== "workbook" && f.firstInvalid()) return;
        return finishForm(f);
      }
      clearTimeout(timer);
      saveDirty();
      if (el.hasAttribute("data-wb-next")) {
        if (!f.validStep()) return;
        return f.go(1);
      }
      if (el.hasAttribute("data-wb-back")) return f.go(-1);
      var navEl = el.hasAttribute("data-nav") ? el : el.querySelector("[data-nav]");
      if (navEl) f.jump(navEl.getAttribute("data-nav"));
    },
    true
  );

  /* ---------- tabs ---------- */
  function route(id) {
    if (!P[id]) return;
    Object.keys(P).forEach(function (k) {
      P[k].forEach(function (el) { el.classList.toggle(HIDDEN, k !== id); });
    });
    document.querySelectorAll("[data-tab]").forEach(function (a) {
      a.classList.toggle("is-active", a.getAttribute("data-tab") === id);
    });
    window.scrollTo({ top: 0 });
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("[data-tab]");
    if (!a || !P[a.getAttribute("data-tab")]) return;
    e.preventDefault();
    clearTimeout(timer);
    saveDirty();
    route(a.getAttribute("data-tab"));
  });

  function hubItem(id, cfg, after) {
    var item = document.querySelector('[data-tab="' + id + '"]');
    if (!item) {
      var tpl = document.querySelector('.portal_hub-item[data-tab="workbook"]');
      if (!tpl) return after;
      item = tpl.cloneNode(true);
      item.setAttribute("data-tab", id);
      item.classList.remove("is-active");
    }
    after.parentNode.insertBefore(item, after.nextSibling);
    var t = item.querySelector(".portal_style-nav-item");
    var s = item.querySelector(".portal_style-paragraph");
    if (t) t.textContent = cfg.title;
    if (s) s.textContent = cfg.sub;
    item.classList.remove(HIDDEN);
    return item;
  }

  var ARROWS = {
    "\u2197": "M7 17L17 7M9 7h8v8",
    "\u2193": "M12 5v14M6 13l6 6 6-6",
    "\u2192": "M5 12h14M13 6l6 6-6 6",
    "\u203a": "M9 6l6 6-6 6",
  };
  function arrowSvg(d) {
    return '<svg viewBox="0 0 24 24" width="0.9em" height="0.9em" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-0.1em"><path d="' + d + '"/></svg>';
  }
  function swapArrows(root) {
    if (!root) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var hits = [];
    while (walker.nextNode()) if (/[\u2197\u2193\u2192]/.test(walker.currentNode.nodeValue)) hits.push(walker.currentNode);
    hits.forEach(function (n) {
      var span = document.createElement("span");
      span.innerHTML = esc(n.nodeValue).replace(/[\u2197\u2193\u2192]/g, function (ch) { return arrowSvg(ARROWS[ch]); });
      n.parentNode.replaceChild(span, n);
    });
  }

  function day(ms) {
    return ms ? new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
  }
  function loadRequests(box) {
    callFunction("get-requests", { token: portal.token })
      .then(function (r) {
        var tasks = (r && r.tasks) || [];
        if (!tasks.length) {
          box.textContent = r && r.configured === false ? "Your requests will appear here soon." : "No requests yet. Submit one from Make a Request.";
          return;
        }
        var groups = {};
        var order = [];
        tasks.forEach(function (t) {
          var k = t.status.toLowerCase();
          if (!groups[k]) { groups[k] = { name: t.status, color: t.color, type: t.type, order: t.order, items: [] }; order.push(k); }
          groups[k].items.push(t);
        });
        var rank = function (g) { return (g.type === "closed" || g.type === "done" ? 1000 : 0) + g.order; };
        order.sort(function (a, b) { return rank(groups[a]) - rank(groups[b]); });
        if (!document.getElementById("rq-style")) {
          var st = document.createElement("style");
          st.id = "rq-style";
          st.textContent = "[data-request-list] summary::-webkit-details-marker{display:none}.rq-chev{display:inline-flex;width:1rem;transition:transform .2s}[data-request-list] details[open] .rq-chev{transform:rotate(90deg)}";
          document.head.appendChild(st);
        }
        box.className = "";
        box.innerHTML = '<div class="request_head"><div class="request_name is-label">Task Name</div><div class="request_date is-label">Date Created</div><div class="request_date is-label">Due Date</div></div>' + order.map(function (k) {
          var g = groups[k];
          var c = /^#[0-9a-f]{3,8}$/i.test(g.color) ? g.color : "#87909e";
          var hx = c.length === 4 ? c.replace(/([0-9a-f])/gi, "$1$1").slice(1) : c.slice(1, 7);
          var lum = (parseInt(hx.slice(0, 2), 16) * 299 + parseInt(hx.slice(2, 4), 16) * 587 + parseInt(hx.slice(4, 6), 16) * 114) / 1000;
          var fg = lum > 160 ? "#1a1a1a" : "#fff";
          var done = g.type === "closed" || g.type === "done";
          return '<details class="request_group"' + (done ? "" : " open") + '>' +
            '<summary class="request_summary"><span class="rq-chev">' + arrowSvg(ARROWS["\u203a"]) + '</span>' +
            '<span class="request_pill" style="background:' + c + ';color:' + fg + '">' + esc(g.name) + "</span>" +
            '<span class="request_count">' + g.items.length + "</span></summary>" +
            g.items.map(function (t) {
              return '<div class="request_row"><div class="request_name">' + esc(t.name) + '</div><div class="request_date">' + day(t.created) + '</div><div class="request_date">' + (t.due ? day(t.due) : "—") + "</div></div>";
            }).join("") +
            "</details>";
        }).join("");
      })
      .catch(function (err) {
        console.error("Say When portal: requests", err);
        box.textContent = "Couldn't load your requests. Please refresh to try again.";
      });
  }


  /* ---------- brand style cards (Personality) ---------- */
  var STYLE_PER_PAGE = 6;
  var HEART = '<svg viewBox="0 0 24 24" width="0.95em" height="0.95em" aria-hidden="true"><path fill="currentColor" d="M12 21s-7.5-4.6-9.6-9.2C1 8.6 3 5 6.6 5c2 0 3.4 1.1 4.2 2.4h2.4C14 6.1 15.4 5 17.4 5 21 5 23 8.6 21.6 11.8 19.5 16.4 12 21 12 21z"/></svg>';
  var CROSS = '<svg viewBox="0 0 24 24" width="0.85em" height="0.85em" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>';
  function styleCards() {
    var first = document.querySelector("[data-style-step]");
    if (!first || first.hasAttribute("data-style-ready")) return;
    first.setAttribute("data-style-ready", "");
    var list = first.querySelector(".w-dyn-items") || first.querySelector(".style-card_grid");
    var cards = [].slice.call(first.querySelectorAll("[data-style-card]"));
    if (!list || !cards.length) return;
    var st = document.createElement("style");
    st.textContent =
      ".style-pick{transition:background-color .15s,color .15s}.style-pick input{position:absolute;opacity:0;width:1px;height:1px;pointer-events:none}" +
      ".style-pick:has(input:focus-visible){outline:2px solid var(--input-accent);outline-offset:2px}" +
      ".style-pick.is-love:has(input:checked){background:var(--_color-modes---bg-accent-3,#2d645f);border-color:var(--_color-modes---bg-accent-3,#2d645f);color:#fff}" +
      ".style-pick.is-dislike:has(input:checked){background:var(--_color-modes---text,#142823);border-color:var(--_color-modes---text,#142823);color:#fff}" +
      "[data-style-card][data-pick=love]{border-color:var(--_color-modes---bg-accent-3,#2d645f);box-shadow:0 0 0 2px var(--_color-modes---bg-accent-3,#2d645f)}" +
      "[data-style-card][data-pick=dislike] .style-card_images{opacity:.45;filter:grayscale(1)}" +
      ".style-picks figure{margin:0;width:4.5rem;font-size:.75rem;line-height:1.2}" +
      ".style-picks img{width:100%;aspect-ratio:5/7;object-fit:cover;border-radius:.25rem;display:block;margin-bottom:.25rem}" +
      ".style-guard{position:absolute;opacity:0;width:1px;height:1px;pointer-events:none}";
    document.head.appendChild(st);

    cards.sort(function (a, b) { return (Number(a.getAttribute("data-order")) || 0) - (Number(b.getAttribute("data-order")) || 0); });
    cards.forEach(function (card) {
      var slug = card.getAttribute("data-style") || txt(card).toLowerCase().replace(/[^a-z0-9]+/g, "-");
      var name = card.querySelector(".portal_style-h4");
      var era = card.querySelector(".portal_style-paragraph");
      card.setAttribute("data-name", name ? txt(name) : slug);
      card.setAttribute("data-era", era ? txt(era) : "");
      var label = card.getAttribute("data-name");
      var row = document.createElement("div");
      row.className = "style-card_actions";
      row.innerHTML =
        '<label class="style-pick is-love" title="Love it"><input type="radio" name="style-' + esc(slug) + '" value="love" aria-label="Love ' + esc(label) + '">' + HEART + "</label>" +
        '<label class="style-pick is-dislike" title="Not for me"><input type="radio" name="style-' + esc(slug) + '" value="dislike" aria-label="Dislike ' + esc(label) + '">' + CROSS + "</label>";
      var meta = document.createElement("div");
      meta.className = "style-card_meta";
      var words = document.createElement("div");
      if (name) words.appendChild(name);
      if (era) words.appendChild(era);
      meta.appendChild(words);
      meta.appendChild(row);
      card.appendChild(meta);
    });

    var wraps = cards.map(function (c) { return c.closest(".w-dyn-item") || c; });
    var pages = [first];
    var prev = first;
    for (var i = STYLE_PER_PAGE; i < wraps.length; i += STYLE_PER_PAGE) {
      var clone = first.cloneNode(false);
      clone.removeAttribute("data-style-ready");
      clone.innerHTML = first.innerHTML;
      var intro = clone.querySelector("[data-style-intro]");
      if (intro) intro.remove();
      var cl = clone.querySelector(".w-dyn-items") || clone.querySelector(".style-card_grid");
      cl.innerHTML = "";
      prev.parentNode.insertBefore(clone, prev.nextSibling);
      pages.push(clone);
      prev = clone;
    }
    list.innerHTML = "";
    pages.forEach(function (pg, n) {
      var target = n === 0 ? list : pg.querySelector(".w-dyn-items") || pg.querySelector(".style-card_grid");
      wraps.slice(n * STYLE_PER_PAGE, (n + 1) * STYLE_PER_PAGE).forEach(function (w) { target.appendChild(w); });
      var cnt = document.createElement("div");
      cnt.className = "portal_style-paragraph";
      cnt.setAttribute("data-style-count", "");
      cnt.style.marginTop = "1rem";
      target.parentNode.appendChild(cnt);
    });
    var guard = document.createElement("input");
    guard.type = "text";
    guard.className = "style-guard";
    guard.tabIndex = -1;
    guard.setAttribute("aria-hidden", "true");
    pages[pages.length - 1].querySelector("[data-style-count]").after(guard);

    var root = first.parentNode;
    var wasChecked = null;
    root.addEventListener("pointerdown", function (e) {
      var r = e.target.closest && e.target.closest(".style-pick");
      var inp = r && r.querySelector("input");
      wasChecked = inp && inp.checked ? inp : null;
    }, true);
    root.addEventListener("click", function (e) {
      var r = e.target.closest && e.target.closest(".style-pick");
      var inp = r && r.querySelector("input");
      if (inp && inp === wasChecked) {
        setTimeout(function () { inp.checked = false; inp.dispatchEvent(new Event("change", { bubbles: true })); }, 0);
      }
      wasChecked = null;
    }, true);

    function refresh() {
      var picked = { love: [], dislike: [] };
      cards.forEach(function (card) {
        var on = card.querySelector("input:checked");
        var v = on ? on.value : "";
        if (v) card.setAttribute("data-pick", v); else card.removeAttribute("data-pick");
        if (v) picked[v].push(card);
      });
      var line = "♥ " + picked.love.length + " loved · ✕ " + picked.dislike.length + " disliked";
      root.querySelectorAll("[data-style-count]").forEach(function (el) { el.textContent = line; });
      guard.setCustomValidity(picked.love.length && picked.dislike.length ? "" : "Mark at least one style you love (♥) and one you dislike (✕) to continue.");
      root.querySelectorAll("[data-style-picks]").forEach(function (box) {
        var set = picked[box.getAttribute("data-style-picks")] || [];
        box.className = "style-picks";
        box.innerHTML = set.length
          ? set.map(function (c) {
              var img = c.querySelector("img");
              return "<figure>" + (img ? '<img src="' + esc(img.currentSrc || img.src) + '" alt="">' : "") + "<figcaption>" + esc(c.getAttribute("data-name")) + "</figcaption></figure>";
            }).join("")
          : "<figure style=\"width:auto\"><figcaption>None marked yet. Go back to mark at least one.</figcaption></figure>";
      });
    }
    root.addEventListener("change", function (e) { if (e.target.closest && e.target.closest("[data-style-card]")) refresh(); });
    refresh();
    styleCards.picks = function () {
      var out = { love: [], dislike: [] };
      cards.forEach(function (c) {
        var on = c.querySelector("input:checked");
        if (on) out[on.value].push(c.getAttribute("data-name") + (c.getAttribute("data-era") ? " (" + c.getAttribute("data-era") + ")" : ""));
      });
      return out;
    };
  }

  function setup(d) {
    built = true;
    styleCards();
    var w9Link = document.querySelector('[data-hub="w9"]');
    if (w9Link && portal.state === "app") w9Link.classList.remove(HIDDEN);
    var forms = d.forms || (d.workbook ? ["workbook"] : []);
    var brand = [].slice.call(document.querySelectorAll('[data-panel="workbook"]'));
    if (!brand.length) {
      [document.querySelector("[data-portal-workbook]"), document.querySelector(".layout_app-content")].forEach(function (el) {
        if (el) { el.setAttribute("data-panel", "workbook"); brand.push(el); }
      });
    }
    var content = brand.filter(function (el) { return el.querySelector("[data-section]"); })[0];
    var host = content && content.parentNode;
    if (!host) return;

    var logo = [].slice.call(host.children).filter(function (el) {
      return el.classList.contains("data-section") && !el.hasAttribute("data-section") && !el.querySelector("[data-portal-form]");
    })[0];
    if (logo && (d.logo_options || []).length) {
      var lh = document.createElement("h2");
      lh.className = "portal_style-h1 " + HIDDEN;
      lh.textContent = "Logo Options";
      host.insertBefore(lh, logo);
      var ls = document.createElement("div");
      ls.innerHTML = SPACER;
      ls = ls.firstElementChild;
      ls.classList.add(HIDDEN);
      host.insertBefore(ls, logo);
      var lw = document.createElement("div");
      lw.className = "layout_app-content " + HIDDEN;
      lw.innerHTML = '<div class="layout_app-grid"><div class="layout_foundations-wrap"></div></div>';
      host.insertBefore(lw, logo);
      lw.querySelector(".layout_foundations-wrap").appendChild(logo);
      logo.classList.remove(HIDDEN);
      lh.setAttribute("data-panel", "logos");
      ls.setAttribute("data-panel", "logos");
      lw.setAttribute("data-panel", "logos");
      P.logos = [lh, ls, lw];
      var lc = logo.querySelector(".data-section-content");
      var list = logo.querySelector("[data-logo-list]");
      var stEl = logo.querySelector("[data-logo-status]");
      if (stEl) stEl.remove();
      if (lc && list) {
        var opts = d.logo_options;
        var choiceP = Promise.resolve();
        var picked = function () { var r = list.querySelector("input:checked"); return r ? r.value : ""; };
        list.innerHTML = "";
        list.style.cssText = "display:grid;grid-template-columns:repeat(auto-fill,minmax(min(240px,100%),240px));gap:4rem;align-items:start;margin-top:2rem";
        opts.forEach(function (x, i) {
          var name = x.label || "Option " + (i + 1);
          var kw = String(x.keywords || "").split(",").map(function (k) { return k.trim(); }).filter(Boolean).slice(0, 3);
          var card = document.createElement("div");
          card.className = "logo-option_card flex-vertical-1-rem";
          card.innerHTML = '<img class="logo-option_image" alt="' + esc(name) + '" src="' + esc(x.image_url) + '">' +
            '<label class="foundations_checkbox-field"><input type="radio" name="logo" class="radio-button" value="' + esc(x.id) + '"' + (x.id === d.logo_choice ? " checked" : "") + '><span class="foundations_checkbox-label">' + esc(name) + "</span></label>" +
            (x.rationale ? '<div class="portal_style-paragraph">' + esc(x.rationale) + "</div>" : "") +
            (kw.length ? '<div class="portal_style-paragraph"><strong>Keywords:</strong> ' + esc(kw.join(", ")) + "</div>" : "");
          card.querySelector("input").addEventListener("change", function () {
            choiceP = callFunction("save-logo-choice", { token: portal.token, purchase_id: portal.purchaseId, option_id: x.id }).catch(function () {});
          });
          list.appendChild(card);
        });
        var nw = document.createElement("div");
        nw.setAttribute("data-portal-form", "logos");
        nw.style.marginTop = "4rem";
        nw.innerHTML = '<div class="data-step-question"><div class="form_label">Add any thoughts, comments, or hesitations here.</div><textarea class="form_input is-text-area w-input" maxlength="5000" id="logo-notes" name="logo-notes" data-name="logo-notes" autocorrect="on" spellcheck="true"></textarea></div>' +
          SPACER + '<div class="flex-horizontal-1rem" style="gap:0.5rem"><a role="button" data-wb-finish href="#" class="button w-button">Submit</a><a role="button" data-logo-clear href="#" class="button is-secondary">Clear selection</a></div><div data-save-status class="portal_style-paragraph"></div>';
        lc.appendChild(nw);
        nw.querySelector("[data-logo-clear]").addEventListener("click", function (e) {
          e.preventDefault();
          list.querySelectorAll("input").forEach(function (r) { r.checked = false; });
          choiceP = callFunction("save-logo-choice", { token: portal.token, purchase_id: portal.purchaseId, clear: true }).catch(function () {});
        });
        F.logos = {
          id: "logos", title: "Logo Options", root: logo, snap: {}, quiet: true, update: function () {},
          sections: [{ el: nw, id: "logo-notes" }],
          wait: function () { return choiceP; },
          firstInvalid: function () {
            if (picked()) return false;
            setStatus(F.logos, "Please choose a logo before submitting.");
            return true;
          },
          items: function () {
            var o = opts.filter(function (x) { return x.id === picked(); })[0];
            var a = [{ t: "h2", x: "Logo Options" }];
            if (o) {
              a.push({ t: "q", x: "Selected logo" }, { t: "a", x: o.label || "Option" });
              if (o.image_url) a.push({ t: "img", x: o.image_url });
              if (o.rationale) a.push({ t: "q", x: "Rationale" }, { t: "a", x: o.rationale });
              if (o.keywords) a.push({ t: "q", x: "Keywords" }, { t: "a", x: o.keywords });
            }
            a.push({ t: "q", x: "Add any thoughts, comments, or hesitations here." }, { t: "a", x: nw.querySelector("textarea").value.trim() });
            return a;
          }
        };
      }
      var logoTab = document.querySelector('[data-tab="logos"]');
      if (logoTab) logoTab.classList.remove(HIDDEN);
    }

    if (forms.indexOf("workbook") > -1) {
      P.workbook = brand;
      F.workbook = { id: "workbook", title: "Brand Foundations", root: content, snap: {} };
    }
    var prev = document.querySelector('.portal_hub-item[data-tab="workbook"]');
    forms.forEach(function (id) {
      if (id === "workbook" || !FORMS[id]) return;
      var cfg = FORMS[id];
      var el = document.createElement("div");
      el.className = HIDDEN;
      el.setAttribute("data-panel", id);
      cfg = expand(cfg, Math.max(1, (d.qty || {})[id.replace(/^addon-/, "")] || 1));
      el.innerHTML = panelHtml(id, cfg);
      host.appendChild(el);
      P[id] = [el];
      F[id] = { id: id, title: cfg.title, root: el, snap: {} };
      if (prev) prev = hubItem(id, cfg, prev);
    });
    if (d.website_offer && d.website_offer.options.length && prev) {
      var wo = d.website_offer;
      var wTitle = wo.has_website ? "Add to Your Website" : "Add a Website";
      var wel = document.createElement("div");
      wel.className = HIDDEN;
      wel.setAttribute("data-panel", "add-website");
      wel.innerHTML = '<h2 class="portal_style-h1">' + wTitle + "</h2>" + SPACER +
        '<div class="layout_app-content" style="max-width:44rem"><div class="layout_app-grid"><div class="layout_foundations-wrap">' +
        '<div class="portal_style-paragraph">' + (wo.has_website
          ? "Add pages or features to your website. After checkout, any new forms show up here in your portal."
          : "Websites are built in Webflow on your new brand: $500 for the landing page, $250 for each extra page. After checkout, the Website Foundations form shows up here in your portal.") + "</div>" +
        (/[?&]checkout=done/.test(location.search) ? '<div class="portal_style-paragraph"><strong>Thank you! Your payment went through.</strong> Your new forms can take a few minutes to appear. Refresh this page to check.</div>' : "") +
        SPACER + '<div data-web-options class="flex-vertical-1-rem"></div>' + SPACER +
        '<div class="portal_style-h4" data-web-total></div>' + SPACER +
        '<div class="flex-horizontal-1rem" style="gap:0.5rem"><a role="button" href="#" data-web-checkout class="button w-button">Continue to checkout</a></div>' +
        '<div data-web-status class="portal_style-paragraph"></div></div></div></div>';
      host.appendChild(wel);
      P["add-website"] = [wel];
      var wList = wel.querySelector("[data-web-options]");
      wo.options.forEach(function (o) {
        var row = document.createElement("label");
        row.className = "foundations_checkbox-field";
        row.style.cssText = "display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap";
        row.innerHTML = '<input type="checkbox" class="radio-button" value="' + esc(o.key) + '"' + (o.key === "website" ? " checked" : "") + ">" +
          '<span class="foundations_checkbox-label">' + esc(o.name) + " · $" + o.price.toLocaleString() + esc(o.unit || "") + (o.note ? " (" + esc(o.note) + ")" : "") + "</span>" +
          (o.maxQty ? '<input type="number" min="1" max="' + o.maxQty + '" value="1" class="form_input w-input" data-web-qty style="width:5rem;margin:0" aria-label="How many">' : "");
        wList.appendChild(row);
      });
      var wBoxes = [].slice.call(wList.querySelectorAll('input[type="checkbox"]'));
      var wSite = wBoxes.filter(function (b) { return b.value === "website"; })[0];
      var wQty = function (b) {
        var n = b.parentNode.querySelector("[data-web-qty]");
        return n ? Math.min(Math.max(parseInt(n.value, 10) || 1, 1), parseInt(n.max, 10) || 1) : 1;
      };
      var wOpt = function (b) { return wo.options.filter(function (x) { return x.key === b.value; })[0]; };
      var wRefresh = function () {
        if (wSite && wBoxes.some(function (b) { return b.checked && b !== wSite; })) wSite.checked = true;
        var total = 0, renews = "";
        wBoxes.forEach(function (b) {
          var o = wOpt(b);
          if (!b.checked || (o.note && !o.every)) return;
          total += o.price * wQty(b);
          if (o.every) renews = ", then $" + o.price.toLocaleString() + " every " + o.every;
        });
        wel.querySelector("[data-web-total]").textContent = "Total today: $" + total.toLocaleString() + renews;
      };
      wList.addEventListener("change", function (e) {
        var o = e.target.checked && wOpt(e.target);
        var other = o && o.every && wBoxes.filter(function (b) { return b.checked && b !== e.target && wOpt(b).every && wOpt(b).every !== o.every; })[0];
        if (other) other.checked = false;
        wStatus.textContent = other ? "The " + o.name + " and " + wOpt(other).name + " renew on different schedules, so please buy them one at a time." : "";
        wRefresh();
      });
      wList.addEventListener("input", function (e) {
        if (e.target.hasAttribute("data-web-qty")) { e.target.parentNode.querySelector('input[type="checkbox"]').checked = true; wRefresh(); }
      });
      wRefresh();
      var wBtn = wel.querySelector("[data-web-checkout]");
      var wStatus = wel.querySelector("[data-web-status]");
      wBtn.addEventListener("click", function (e) {
        e.preventDefault();
        if (wBtn.getAttribute("aria-disabled") === "true") return;
        var picked = wBoxes.filter(function (b) { return b.checked; });
        if (!picked.length) { wStatus.textContent = "Choose at least one item."; return; }
        var qty = {};
        picked.forEach(function (b) { if (wQty(b) > 1) qty[b.value] = wQty(b); });
        wBtn.setAttribute("aria-disabled", "true");
        wBtn.style.opacity = ".55";
        wStatus.textContent = "Starting checkout…";
        fetch(CHECKOUT_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ upgrade: portal.purchaseId, token: portal.token, email: wo.email, addons: picked.map(function (b) { return b.value; }), qty: qty }),
        })
          .then(function (r) { return r.json(); })
          .then(function (r) {
            if (!r.url) throw new Error(r.error || "No checkout link");
            window.location.assign(r.url);
          })
          .catch(function (err) {
            console.error("Say When portal: checkout", err);
            wStatus.textContent = "Couldn't start checkout. Please try again.";
            wBtn.removeAttribute("aria-disabled");
            wBtn.style.opacity = "";
          });
      });
      prev = hubItem("add-website", { title: wTitle, sub: "Shop" }, prev);
    }
    if (d.requests) {
      var rq = d.requests;
      var rel = document.createElement("div");
      rel.className = HIDDEN;
      rel.setAttribute("data-panel", "requests");
      rel.innerHTML = '<h2 class="portal_style-h1">Make a Request</h2>' + SPACER + (rq.form_url
        ? '<div class="portal_style-paragraph is-light" style="max-width:44rem;margin-bottom:0.75rem;font-weight:300;font-size:var(--_typography---paragraph-size--small)">Need a teammate to submit requests? Share the form link — it works on its own, without portal access.</div>' +
          '<div class="flex-horizontal-1rem" style="gap:0.5rem;margin-bottom:2rem"><a class="button is-tertiary" href="' + esc(rq.form_url) + '" target="_blank" rel="noopener">Open form in new tab</a><a role="button" href="#" data-rq-copy class="button is-tertiary">Copy form link</a></div>'
        : "") + '<div class="layout_app-content" style="max-width:44rem"><div class="layout_app-grid"><div class="layout_foundations-wrap" style="background-color:#fff">' + (rq.form_url
        ? '<iframe class="clickup-embed clickup-dynamic-height" src="' + esc(rq.form_url) + '" width="100%" height="900" style="border:0;background:transparent" title="Design request form"></iframe>'
        : '<div class="portal_style-paragraph">The request form is coming soon.</div>') + "</div></div></div>";
      host.appendChild(rel);
      var cp = rel.querySelector("[data-rq-copy]");
      if (cp) cp.addEventListener("click", function (e) {
        e.preventDefault();
        var done = function () { cp.textContent = "Link copied"; setTimeout(function () { cp.textContent = "Copy form link"; }, 2000); };
        var fallback = function () {
          var ta = document.createElement("textarea");
          ta.value = rq.form_url;
          ta.style.cssText = "position:fixed;opacity:0";
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand("copy"); done(); } catch (x) {}
          ta.remove();
        };
        if (navigator.clipboard) navigator.clipboard.writeText(rq.form_url).then(done, fallback); else fallback();
      });
      if (rq.drive_url) {
        var w9 = document.querySelector('[data-hub="w9"]') || document.querySelector('.portal_hub-item[href*="W9"]');
        if (w9) {
          var dr = w9.cloneNode(true);
          dr.removeAttribute("data-hub");
          dr.href = rq.drive_url;
          dr.target = "_blank";
          dr.rel = "noopener";
          var dt = dr.querySelector(".portal_style-nav-item");
          var ds = dr.querySelector(".portal_style-paragraph");
          if (dt) dt.textContent = "Shared Drive";
          if (ds) ds.textContent = "Open ↗";
          w9.parentNode.insertBefore(dr, w9);
        }
      }
      P.requests = [rel];
      if (rq.form_url) {
        var cs = document.createElement("script");
        cs.src = "https://app-cdn.clickup.com/assets/js/forms-embed/v1.js";
        document.body.appendChild(cs);
      }
      var all = document.createElement("div");
      all.className = HIDDEN;
      all.setAttribute("data-panel", "all-requests");
      all.innerHTML = '<h2 class="portal_style-h1">All Requests</h2>' + SPACER + '<div class="layout_app-content" style="max-width:44rem"><div class="layout_app-grid"><div class="layout_foundations-wrap" style="background-color:#fff"><div data-request-list class="portal_style-paragraph">Loading your requests…</div></div></div></div>';
      host.appendChild(all);
      P["all-requests"] = [all];
      loadRequests(all.querySelector("[data-request-list]"));
      if (prev) {
        var rqItem = hubItem("requests", { title: "Make a Request", sub: "Submit" }, prev);
        if (rqItem !== prev) {
          rqItem.parentNode.insertBefore(rqItem, rqItem.parentNode.firstElementChild);
          hubItem("all-requests", { title: "All Requests", sub: "View" }, rqItem);
        }
      }
    }
    if (forms.indexOf("workbook") < 0) brand.forEach(function (el) { el.classList.add(HIDDEN); });
    var wbItem = document.querySelector('.portal_hub-item[data-tab="workbook"]');
    if (wbItem) wbItem.classList.toggle(HIDDEN, forms.indexOf("workbook") < 0);
    var webItem = document.querySelector('[data-tab="website"]');
    if (webItem && forms.indexOf("website") < 0) webItem.classList.add(HIDDEN);

    ORDER = Object.keys(F);
    portal.forms = F;
    ORDER.forEach(function (id) {
      if (F[id].quiet) return;
      try { engine(F[id]); } catch (err) { console.error("Say When portal: form " + id, err); }
    });
    swapArrows(document.querySelector("[data-portal-hub]"));
    var firstId = P["add-website"] && /[?&]checkout=/.test(location.search) ? "add-website"
      : d.requests ? "requests" : forms.indexOf("workbook") > -1 ? "workbook" : forms[0] || "";
    if (firstId) route(firstId);
  }

  /* ---------- purchases nav: each project purchase holds its own forms ---------- */
  function purchaseUrl(id) {
    return window.location.pathname + "?p=" + encodeURIComponent(id) + window.location.hash;
  }
  function purchaseTitle(row, p, brand) {
    var t = row.querySelector("[data-hub-title]");
    if (!t) return;
    var n = (p.addons || []).length;
    var pkg = p.name + (n ? " + " + n + " Add-On" + (n > 1 ? "s" : "") : "");
    t.innerHTML = '<span class="purchase_brand">' + esc(brand || pkg) + "</span>" +
      (brand ? '<span class="purchase_pkg">' + esc(pkg) + "</span>" : "");
  }
  function nestUnder(row, items) {
    var group = document.createElement("div");
    group.className = "purchase_group";
    row.parentNode.insertBefore(group, row);
    group.appendChild(row);
    if (!items.length) return;
    var nest = document.createElement("div");
    nest.className = "purchase_nested";
    items.forEach(function (el) { nest.appendChild(el); });
    group.appendChild(nest);
  }
  function purchaseNav(d) {
    var list = document.querySelector('[data-hub-list="purchases"]');
    var purchases = d.purchases || [];
    if (!list || !purchases.length) return;
    if (!document.getElementById("pn-style")) {
      var st = document.createElement("style");
      st.id = "pn-style";
      st.textContent =
        ".purchase_row>*{grid-column:1}" +
        ".purchase_row [data-hub-title]{display:block;font-family:var(--_typography---default);font-weight:700;font-size:var(--_typography---heading-size--xsmall);line-height:100%;letter-spacing:0}" +
        ".purchase_row [data-hub-meta]{margin:0;font-size:var(--_typography---paragraph-size--2xsmall);font-weight:300;line-height:135%;color:var(--_color-modes---bg)}" +
        "[data-purchase-link]{cursor:pointer}[data-purchase-link] [data-hub-title]{color:var(--_color-modes---bg-accent-1)}" +
        "[data-purchase-link]:hover .purchase_brand{text-decoration:underline}" +
        ".purchase_group>.purchase_row{padding-bottom:0}" +
        ".purchase_nested .portal_hub-item{flex-wrap:wrap;align-items:baseline;justify-content:space-between;column-gap:.5rem;row-gap:0;padding:.4375rem .625rem;border-radius:.375rem;text-decoration:none;transition:background-color .2s}" +
        ".purchase_nested .portal_hub-item:hover{background-color:var(--_color-modes---bg-accent-3)}" +
        ".purchase_nested .portal_style-nav-item{flex:0 1 auto;min-width:0;font-size:var(--_typography---paragraph-size--xsmall);font-weight:400;line-height:125%}" +
        ".purchase_nested .portal_style-paragraph{flex:none;margin:0;font-size:var(--_typography---paragraph-size--2xsmall);font-weight:300;line-height:125%;color:var(--_color-modes---bg);white-space:nowrap}" +
        ".purchase_nested .portal_hub-item.is-active{background-color:var(--_color-modes---bg);color:var(--_color-modes---text)}" +
        ".purchase_nested .portal_hub-item.is-active .portal_style-nav-item{font-weight:700}" +
        ".purchase_nested .portal_hub-item.is-active .portal_style-paragraph{font-weight:600;color:var(--_color-modes---text)}";
      document.head.appendChild(st);
    }
    var rows = [].slice.call(list.children).filter(function (el) { return el.classList.contains("portal_hub-item"); });
    var currentRow = null;
    rows.forEach(function (row, i) {
      var p = purchases[i];
      if (!p) return;
      row.setAttribute("data-purchase-id", p.id);
      row.classList.add("purchase_row");
      purchaseTitle(row, p, p.brand);
      if (p.id === portal.purchaseId) {
        currentRow = row;
        row.classList.add("is-active");
        row.setAttribute("aria-current", "true");
      } else if (p.project) {
        row.setAttribute("data-purchase-link", "");
        row.setAttribute("role", "link");
        row.tabIndex = 0;
        var ar = document.createElement("span");
        ar.className = "purchase_arrow";
        ar.setAttribute("aria-hidden", "true");
        ar.innerHTML = arrowSvg(ARROWS["\u2192"]);
        row.appendChild(ar);
        var go = function () { saveDirty(true); window.location.assign(purchaseUrl(p.id)); };
        row.addEventListener("click", go);
        row.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
      }
    });
    var planRow = null;
    if (d.requests) {
      rows.forEach(function (row, i) {
        var p = purchases[i];
        if (!planRow && p && !p.project && p.paid_at === d.requests.since) planRow = row;
      });
    }
    var rqItems = ["requests", "all-requests"].map(function (id) { return document.querySelector('.portal_hub-item[data-tab="' + id + '"]'); })
      .filter(function (el) { return el && !el.classList.contains(HIDDEN); });
    if (planRow) nestUnder(planRow, rqItems);
    if (!currentRow) return;
    var ids = ["workbook", "logos", "website"].concat(Object.keys(F).filter(function (k) { return k.indexOf("addon-") === 0; }), ["add-website"]);
    nestUnder(currentRow, ids.map(function (id) { return document.querySelector('.portal_hub-item[data-tab="' + id + '"]'); })
      .filter(function (el) { return el && !el.classList.contains(HIDDEN); }));
    var brandInput = document.querySelector('[data-panel="workbook"] [name="Brand-Name"], [data-panel="workbook"] #Brand-Name');
    if (brandInput && portal.purchase) {
      brandInput.addEventListener("input", function () {
        purchaseTitle(currentRow, portal.purchase, brandInput.value.trim());
      });
    }
  }

  document.addEventListener("portal:ready", function (e) {
    var d = e.detail || {};
    if (portal.state === "invalid" || portal.state === "error") return;
    if (!built) {
      setup(d);
      setTimeout(function () { purchaseNav(d); }, 0);
    }
    ORDER.forEach(function (id) {
      var f = F[id];
      populate(f, portal.answers);
      f.update();
      var meta = portal.answers[metaKey(f)];
      if (f.quiet) {
        if (meta && meta.submittedAt) setStatus(f, "Sent " + fmt(meta.submittedAt) + ". You can still update your answers.");
        return;
      }
      if (meta && meta.submittedAt) setStatus(f, "Sent " + fmt(meta.submittedAt) + ". You can still update your answers.");
      else if (d.lastSaved) setStatus(f, "Last saved " + fmt(d.lastSaved));
    });
  });

  /* ---------- PDF + export ---------- */
  function txt(el) { return el.textContent.replace(/\s+/g, " ").trim(); }
  function currentBrand() {
    var input = document.querySelector('[data-panel="workbook"] [name="Brand-Name"], [data-panel="workbook"] #Brand-Name');
    return (input && input.value.trim()) || (portal.purchase && portal.purchase.brand) || "";
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function scaleLabels(l, r) {
    return [l, "Somewhat " + l, "Neither " + l + " or " + r, "Somewhat " + r, r];
  }

  function walk(f) {
    var out = [];
    f.sections.forEach(function (s) {
      var sec = s.el;
      var h = sec.querySelector(".data-section-header h2");
      if (h) out.push({ t: "h2", x: txt(h) });
      var chosen = null;
      var seen = {};
      function flush() {
        if (chosen) out.push({ t: "a", x: chosen.join(", ") });
        chosen = null;
      }
      sec.querySelectorAll(".portal_style-h3, .portal_style-h4, .form_label, .portal_style-paragraph, .scale-row, [data-style-picks], input, textarea, select").forEach(function (el) {
        if (el.closest('[data-style-step], [data-wb-step="cover"], .data-step-question.is-hidden')) return;
        if (el.hasAttribute("data-style-picks")) {
          flush();
          var pk = styleCards.picks ? styleCards.picks() : { love: [], dislike: [] };
          var which = el.getAttribute("data-style-picks");
          out.push({ t: "q", x: which === "love" ? "Styles marked \u2665" : "Styles marked \u2715" });
          out.push({ t: "a", x: (pk[which] || []).join(", ") });
          return;
        }
        if (el.closest("[data-style-picks]")) return;
        if (el.matches("input, textarea, select")) {
          if (el.closest(".scale-row")) return;
          var type = (el.type || "").toLowerCase();
          if (type === "hidden" || type === "submit" || type === "button") return;
          if (type === "checkbox") {
            if (!chosen) chosen = [];
            var cw = el.closest(".w-checkbox") || el.parentElement;
            if (el.checked) chosen.push(txt(cw));
            return;
          }
          flush();
          if (type === "radio") {
            if (seen[el.name]) return;
            seen[el.name] = 1;
            var on = sec.querySelector('input[type="radio"][name="' + el.name + '"]:checked');
            out.push({ t: "a", x: on ? on.value : "" });
            return;
          }
          var v = el.tagName === "SELECT" ? (el.value ? el.options[el.selectedIndex].text : "") : el.value;
          out.push({ t: "a", x: v.trim() });
          return;
        }
        flush();
        if (el.classList.contains("scale-row")) {
          var l = txt(el.querySelector(".scale-label.is-left")), r = txt(el.querySelector(".scale-label.is-right"));
          var radios = [].slice.call(el.querySelectorAll("input[type=radio]"));
          var at = radios.findIndex(function (i) { return i.checked; });
          out.push({ t: "q", x: l + " / " + r });
          out.push({ t: "a", x: at < 0 ? "" : scaleLabels(l, r)[at] });
          return;
        }
        if (el.classList.contains("helper")) return;
        var text = txt(el);
        if (!text) return;
        var para = el.classList.contains("portal_style-paragraph");
        out.push({ t: el.classList.contains("portal_style-h3") ? "h3" : el.classList.contains("portal_style-h4") ? "h4" : "q", x: text, p: para });
      });
      flush();
    });
    return out.filter(function (it, i) {
      return !it.p || (out[i + 1] && out[i + 1].t === "a");
    });
  }

  function toMarkdown(items) {
    return items
      .filter(function (i) { return i.t !== "img"; })
      .map(function (i) {
        if (i.t === "h2") return "## " + i.x;
        if (i.t === "h3" || i.t === "h4") return "### " + i.x;
        if (i.t === "q") return "**" + i.x + "**";
        return i.x || "-";
      })
      .join("\n\n");
  }

  function pdfDoc(f, noImg) {
    var INK = "#142823";
    var css =
      "<style>" +
      ".p{width:720px;font-family:Uniformrnd,Helvetica,Arial,sans-serif;color:" + INK + ";background:#fff}" +
      ".p h1{font-size:46px;line-height:1;margin:0 0 10px;font-weight:800}" +
      ".p h2{font-size:22px;margin:0 0 6px;padding-bottom:6px;border-bottom:2px solid " + INK + "}" +
      ".p h3{font-size:17px;font-weight:700;margin:30px 0 6px}.p h4{font-size:13px;font-weight:700;margin:18px 0 4px;text-transform:uppercase}" +
      ".p .intro{font-size:13px;line-height:1.45;margin:0 0 8px}" +
      ".p .sub{font-size:13px;margin:0 0 14px}" +
      ".p .q{font-size:13px;font-weight:700;margin:14px 0 5px}" +
      ".p .a{font-size:13px;line-height:1.45;white-space:pre-wrap;border:1.5px solid " + INK + ";border-radius:8px;padding:8px 10px;min-height:18px}" +
      ".pdf-break{page-break-before:always;break-before:page;height:0}" +
      "</style>";
    var name = (portal.client && portal.client.name) || "";
    var brand = currentBrand();
    var h = css + '<div class="p"><p class="sub">Say When Design Studio</p><h1>' + esc(f.title) + "</h1>";
    h += '<p class="sub">' + (brand ? "<strong>" + esc(brand) + "</strong><br>" : "") + (name ? esc(name) + "<br>" : "") + "Completed " +
      new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) + "</p>";
    var first = true;
    var items = itemsOf(f);
    var pending = null;
    function intro() {
      if (pending !== null) h += '<p class="intro">' + esc(pending) + "</p>";
      pending = null;
    }
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.t === "h2") {
        intro();
        h += (first ? "" : '<div class="pdf-break"></div>') + "<h2>" + esc(it.x) + "</h2>";
        first = false;
      } else if (it.t === "h3") { intro(); h += "<h3>" + esc(it.x) + "</h3>"; }
      else if (it.t === "h4") { intro(); h += "<h4>" + esc(it.x) + "</h4>"; }
      else if (it.t === "q") { intro(); pending = it.x; }
      else if (it.t === "img") { if (!noImg) h += '<img src="' + esc(it.x) + '" crossorigin="anonymous" style="width:260px;display:block;margin:8px 0 4px;border:2px solid ' + INK + ';border-radius:16px">'; }
      else {
        h += '<div class="qa">' + (pending !== null ? '<div class="q">' + esc(pending) + "</div>" : "") + '<div class="a">' + (esc(it.x) || "&nbsp;") + "</div></div>";
        pending = null;
      }
    }
    intro();
    h += "</div>";
    var root = document.createElement("div");
    root.innerHTML = h;
    return root;
  }

  var pdfLib;
  function loadPdfLib() {
    if (window.html2pdf) return Promise.resolve();
    return pdfLib || (pdfLib = new Promise(function (res, rej) {
      var s = document.createElement("script");
      s.src = HTML2PDF;
      s.onload = res;
      s.onerror = rej;
      document.head.appendChild(s);
    }));
  }
  function pdfOptions(filename, quality) {
    return {
      margin: [0.5, 0.5, 0.6, 0.5],
      filename: filename,
      image: { type: "jpeg", quality: quality },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff" },
      jsPDF: { unit: "in", format: "letter", orientation: "portrait" },
      pagebreak: { mode: ["css"], avoid: [".qa"] },
    };
  }
  function pdfBase64(f) {
    return loadPdfLib()
      .then(function () {
        var run = function (noImg) { return window.html2pdf().set(pdfOptions("form.pdf", 0.85)).from(pdfDoc(f, noImg)).outputPdf("datauristring"); };
        return run(false).catch(function () { return run(true); });
      })
      .then(function (uri) { return String(uri).split("base64,")[1] || ""; });
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest("[data-wb-download]");
    if (!btn) return;
    e.preventDefault();
    var panel = btn.closest("[data-panel]");
    var f = panel && F[panel.getAttribute("data-panel")];
    if (!f || btn.getAttribute("aria-busy") === "true") return;
    var label = btn.textContent;
    btn.setAttribute("aria-busy", "true");
    btn.textContent = "Preparing your PDF...";
    loadPdfLib()
      .then(function () {
        var slug = (currentBrand() || (portal.client && portal.client.name) || "client").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        return window.html2pdf().set(pdfOptions(f.title.replace(/\s+/g, "-") + "-" + slug + ".pdf", 0.95)).from(pdfDoc(f)).save();
      })
      .catch(function () {
        alert("Sorry, the PDF could not be created. Please try again, or use a different browser.");
      })
      .then(function () {
        btn.removeAttribute("aria-busy");
        btn.textContent = label;
      });
  });

  window.addEventListener("hashchange", function () { location.reload(); });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", load);
  } else {
    load();
  }
})();
