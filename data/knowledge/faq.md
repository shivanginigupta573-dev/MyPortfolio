---
source: data/site.ts; data/experience.ts; data/projects.ts; data/skills.ts
topic: frequently asked questions about the profile and documented projects
route: /ask
---

## What is Shivangini studying?

Shivangini is an undergraduate Computer Science student at NIT Durgapur. Her portfolio lists academic and open-source software engineering work from 2022 to present.

## What kinds of roles or work interest her?

The portfolio demonstrates full-stack web development, natural language processing, and systems-oriented project work. It does not specify a target job title or availability; ask her directly about role preferences and timing.

## What technologies does she use?

Her listed skills include C++, Python, Java, JavaScript, SQL, Next.js, React, Django, Django REST Framework, Tailwind CSS, PostgreSQL, and REST APIs. Project-specific technologies include Sentence Transformers, UMAP, HDBSCAN, Django Channels, and WebSockets.

## What is CommonRoom?

CommonRoom is a campus marketplace for selling, renting, borrowing, or giving away items. It includes listings, favourites, and conversations associated with listings. The project uses a Next.js frontend and Django REST Framework backend with PostgreSQL, Django Channels, WebSockets, Cloudinary, and JWT authentication.

## How does CommonRoom handle listings and favourites?

Users can create listings and retrieve, edit, or delete their own listings. Listings support category filtering, title search, and pagination at nine listings per page. Users can favourite listings and view their own listings and favourites.

The favourite serializer precomputes a set of favourite listing IDs instead of querying favourites separately for each listing in the listing-list endpoint.

## How does CommonRoom's real-time chat work?

Conversations are associated with listings and contain participants and messages. A Django Channels WebSocket consumer validates the access JWT and verifies that the connecting user is a participant in the conversation.

After authentication and participant checks, messages are saved to the database and broadcast to the conversation's channel group. REST endpoints are used for conversation access and message history.

## How does CommonRoom handle authentication?

The frontend Axios client attaches JWT access tokens to requests. If a 401 response is received, it attempts to refresh the access token and retry the request.

The refresh attempt is implemented as a retry after a 401 response and may not succeed in every scenario. Some listing endpoints allow anonymous access. The implementation does not establish role-based access control.

## What is CommentLens?

CommentLens is a Python, Django REST, React, and Vite project that analyses YouTube comments to identify recurring discussion themes. It uses the YouTube Data API, Sentence Transformers, UMAP, and HDBSCAN.

## How does CommentLens identify discussion themes?

CommentLens fetches top-level YouTube comments, cleans and filters them, generates sentence embeddings with `all-MiniLM-L6-v2`, reduces dimensions with UMAP, and clusters the comments with HDBSCAN. Cosine similarity to cluster centroids selects representative comments. Simple frequent-word heuristics generate topic labels.

## Does CommentLens perform sentiment analysis?

No. CommentLens performs semantic clustering of comments. It does not implement a dedicated sentiment classifier or claim to measure sentiment.

## How many comments can CommentLens currently analyse?

The API fetches a maximum of 50 comments per analysis. It rejects videos with fewer than 10 fetched comments and rejects an analysis if fewer than 5 comments remain after cleaning.

The live frontend may display a `100+ Comments analysed` statistic, but the current backend limit does not support that claim.

## Which technologies have been used in these projects?

CommonRoom uses Next.js, Django REST Framework, PostgreSQL, Django Channels, WebSockets, Cloudinary, and JWT authentication. CommentLens uses Python, Django REST Framework, React, Vite, the YouTube Data API, Sentence Transformers, UMAP, and HDBSCAN.

## Has she worked on NLP or machine learning projects?

CommentLens applies comment cleaning, sentence embeddings, UMAP, HDBSCAN, representative-comment selection, and simple frequency-based topic labelling.

## Does she have open-source experience?

Verified merged contributions include BakeryDemo pull requests #645 and #660, as well as Wagtail GSoC pull request #222. Issue reports and unmerged work are separate and should not be described as merged contributions.

## How can a recruiter contact her?

Use the email published on the portfolio: shivanginigupta573@gmail.com. Her public profiles are GitHub at https://github.com/shivanginigupta573-dev and LinkedIn at https://www.linkedin.com/in/shivangini-gupta-nitd/.

## Is the portfolio chatbot already available?

The `/ask` page presents an interactive portfolio query interface and says RAG assistant integration is planned. Do not imply that a grounded AI chatbot is already running.
