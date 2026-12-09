// Study Hub data: DEMO DATASET (fictional courses, for the public repository).
// In real use this file is maintained by Claude Code: every course file dropped in a subject
// folder becomes a docs[] entry (quick / full / terms views), plus flashcards, quiz and exam questions.
// docs[]   = filed materials per course, grouped by kind: lecture | case | brief | deliverable
// topics[] = radar axes for that subject; every flashcard/quiz item carries a `topic`
window.STUDY_DATA = {
  updated: "2026-12-01",
  objective: "Top of the class (demo)",
  exams: [
    { label: "S1 final exams", date: "2026-12-14" },
    { label: "S2 final exams", date: "2027-03-30" }
  ],
  courses: [
    {
      id: "ml-basics", sem: "S1", n: 1, title: "Machine Learning for Managers", prof: "Demo lecturer",
      ects: 4, exam: "2026-12-14", folder: "S1/01_ML-for-Managers",
      materials: [],
      topics: ["Supervised learning", "Model evaluation", "AI in business"],
      summary: "How machine learning works, how to judge a model, and where it creates value in a firm.",
      docs: [
        {
          id: "ml-s1", kind: "lecture", title: "Session 1: what a model learns", file: "", path: "", date: "2026-09-20", pages: 24,
          quick: [
            "<b>Supervised learning</b> maps inputs to a known label from past examples.",
            "Training data is split into <b>train / validation / test</b> sets to measure generalisation.",
            "<b>Overfitting</b>: the model memorises noise and fails on new data.",
            "Accuracy alone misleads on <b>imbalanced classes</b>: use precision and recall."
          ],
          full: [
            { h: "From examples to predictions", p: ["A supervised model learns a function from labelled examples, then predicts the label of unseen cases."] },
            { h: "Measuring what matters", p: ["Precision answers <i>how many flagged cases were right</i>; recall answers <i>how many real cases were found</i>."] }
          ],
          terms: [
            { t: "Overfitting", d: "Fitting the training data so closely that performance on new data drops." },
            { t: "Recall", d: "Share of real positive cases the model finds." }
          ]
        },
        {
          id: "ml-case1", kind: "case", title: "Case: churn prediction at a telecom operator", file: "", path: "", date: "2026-10-05", pages: 6,
          quick: ["A telecom wants to predict which customers will leave next month.", "Only 4% of customers churn: the classes are imbalanced."],
          full: [{ h: "The situation", p: ["The marketing team can call 2,000 customers a month and asks which ones to call."] }],
          terms: [{ t: "Churn", d: "A customer ending their contract." }],
          solution: {
            framework: "Precision / recall trade-off under a call capacity",
            done: true,
            answers: [
              { q: "Why is 96% accuracy not a good result here?", a: "A model that predicts 'no churn' for everyone already reaches 96%. It finds no churner." },
              { q: "Which metric should the team track?", a: "Precision among the top 2,000 scores, since only 2,000 calls are possible." }
            ]
          }
        }
      ],
      flashcards: [
        { topic: "Supervised learning", q: "What does a supervised model need to learn?", a: "Labelled examples: inputs with the known right answer." },
        { topic: "Model evaluation", q: "Why keep a test set aside?", a: "To measure performance on data the model has never seen." }
      ],
      quiz: [
        {
          topic: "Model evaluation", q: "A fraud model flags 100 transactions; 80 are real frauds. What is its precision?",
          choices: ["20%", "80%", "100%", "It cannot be computed"], answer: 1,
          explain: ["20% is the share of false alarms, not precision.", "Right: 80 of the 100 flagged cases are real frauds.", "Only true if every flag were a real fraud.", "Precision only needs the flagged cases and how many were right."]
        },
        {
          topic: "Supervised learning", q: "Which task is supervised learning?",
          choices: ["Grouping customers with no labels", "Predicting a house price from past sales", "Reducing 50 variables to 3", "Finding unusual logins with no examples"], answer: 1,
          explain: ["No labels: that is clustering, unsupervised.", "Right: past sales give the known price for each example.", "Dimensionality reduction uses no labels.", "Without labelled examples this is anomaly detection, unsupervised."]
        },
        {
          topic: "AI in business", q: "What usually limits the value of a churn model most?",
          choices: ["The algorithm chosen", "What the firm can do with the prediction", "The programming language", "The number of variables"], answer: 1,
          explain: ["Algorithms often perform similarly on business data.", "Right: a prediction creates value only through an action (a call, an offer).", "The language has no effect on value.", "More variables do not guarantee better decisions."]
        }
      ],
      examQuestions: [
        {
          topic: "AI in business", minutes: 20,
          q: "A retailer wants to 'use AI' to reduce stock-outs. How would you frame the project before choosing a model?",
          keyPoints: ["Define the decision the prediction supports", "Pick a metric tied to cost", "Check data availability", "Plan how stores will act on it"],
          model: "Start from the decision (reorder quantity per store), its cost of error, then the data and the metric. The model comes last."
        }
      ]
    },
    {
      id: "digital-bm", sem: "S1", n: 2, title: "Digital Business Models", prof: "Demo lecturer",
      ects: 4, exam: "2026-12-15", folder: "S1/02_Digital-Business-Models",
      materials: [],
      topics: ["Platforms", "Pricing", "Network effects"],
      summary: "How digital firms create and capture value: platforms, freemium pricing and network effects.",
      docs: [
        {
          id: "bm-s1", kind: "lecture", title: "Session 1: platforms and network effects", file: "", path: "", date: "2026-09-22", pages: 30,
          quick: ["A <b>platform</b> connects two or more groups of users.", "<b>Network effects</b>: each new user makes the service more valuable for others.", "Platforms often subsidise one side to attract the other."],
          full: [{ h: "Two-sided markets", p: ["Marketplaces, app stores and payment networks all match two groups whose value depends on each other."] }],
          terms: [{ t: "Network effect", d: "Value of a product rising with the number of its users." }]
        }
      ],
      flashcards: [
        { topic: "Network effects", q: "Direct vs indirect network effect?", a: "Direct: more users of the same group (messaging). Indirect: more users on the other side (more apps attract more phone buyers)." },
        { topic: "Pricing", q: "What is freemium?", a: "A free basic tier that converts a share of users to a paid tier." }
      ],
      quiz: [
        {
          topic: "Platforms", q: "Why do many platforms let one side join for free?",
          choices: ["To avoid taxes", "To attract the side the other side values", "Because costs are zero", "To reduce competition law risks"], answer: 1,
          explain: ["Pricing is not a tax strategy here.", "Right: subsidising one side draws the other, paying side.", "Serving users always has costs.", "Free access does not remove competition law risks."]
        },
        {
          topic: "Pricing", q: "In freemium, what is the key metric?",
          choices: ["Number of free users only", "Conversion rate from free to paid", "Number of features", "Website traffic"], answer: 1,
          explain: ["Free users cost money until some of them pay.", "Right: revenue depends on the share who upgrade.", "Features drive conversion, they are not the metric.", "Traffic is an input, not the business result."]
        }
      ],
      examQuestions: []
    }
  ],
  thesis: {
    updated: "2026-12-01",
    status: "Demo thesis: fictional content showing the thesis workspace.",
    title: "Demo: do small firms gain from AI assistants?",
    shortQ: "Do AI assistants help small firms catch up?",
    question: "Under which conditions do AI assistants create value for small firms? (fictional demo question)",
    keywords: ["AI adoption", "Small firms", "Absorptive capacity"],
    problem: "AI tools are cheap and easy to try, yet adoption in small firms stays shallow.",
    aim: "Identify what separates small firms that turn AI into an advantage from those that do not.",
    context: ["AI assistants became widely available in 2023.", "Small firms have fewer resources to experiment."],
    hypLabel: "Hypotheses", sqNote: "Each sub-question is tested in the interviews.",
    measureLabel: "Measure", measureHead: "How it is measured",
    subQuestions: [
      { id: "SQ1", label: "Use", q: "How do small firms use AI assistants today?",
        hyps: [{ id: "H1", t: "Use stays limited to writing tasks." }], measure: "Interview coding of tasks", refs: ["r1"] }
    ],
    matrix: { title: "Demo matrix", sub: "exposure × capacity", cols: ["Low capacity", "High capacity"],
      rows: [{ label: "Support activities", tag: "tool",
        cells: [{ t: "Bystanders", c: "grey", d: "Could gain time but lack skills.", s: "Training" },
                { t: "Optimisers", c: "blue", d: "Gain time on admin tasks.", s: "Scale use" }] }],
      note: "Fictional content." },
    objectives: ["Map current uses", "Explain differences between firms"],
    gaps: ["Few studies on very small firms"],
    outcomes: [{ tags: [{ t: "Practice", c: "blue" }], t: "A short guide for small-firm owners." }],
    method: { design: [{ k: "Design", v: "Qualitative, 12 interviews" }], analysis: ["Thematic coding"],
      bias: ["Self-selection of firms"], ethics: ["Anonymised interviews"] },
    limitations: [{ t: "Small sample", d: "Results do not generalise to all firms." }],
    planB: { label: "Plan B", q: "How do advisers of small firms see AI?", method: "Interviews with advisers" },
    timeline: [{ date: "2027-03-02", label: "Interim document", sub: "Research design" }],
    journey: [{ topic: "Absorptive capacity", why: "Explains why some firms learn faster." }],
    streams: [{ id: "s1", label: "Technology adoption" }],
    references: [{ id: "r1", stream: "s1", sqs: ["SQ1"], authors: "Cohen & Levinthal", year: 1990,
      title: "Absorptive capacity: a new perspective on learning and innovation", venue: "Administrative Science Quarterly",
      url: "https://doi.org/10.2307/2393553", tier: "A", tierLabel: "Seminal", finding: "Firms need prior knowledge to absorb new knowledge.", use: "Core lens" }],
    avoid: [],
    scopus: ""
  },
  newspaperEditions: [
    {
      week: "Edition of November 30, 2026 (demo)",
      items: [
        {
          courseId: "ml-basics", title: "Demo article: a bank explains why it tracks recall on fraud alerts",
          source: "Demo source", url: "https://example.com/demo-article-1",
          summary: "A fictional article used to show the layout of the weekly newspaper.",
          angle: "Links to the precision / recall trade-off from session 1.", lang: "en"
        },
        {
          courseId: "digital-bm", title: "Demo article: a marketplace drops seller fees to win buyers",
          source: "Demo source", url: "https://example.com/demo-article-2",
          summary: "A fictional article used to show the layout of the weekly newspaper.",
          angle: "A textbook case of subsidising one side of a platform.", lang: "en"
        }
      ]
    }
  ]
};
