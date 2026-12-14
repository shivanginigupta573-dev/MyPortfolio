---
source: data/projects.ts; repository implementation facts
topic: CommonRoom campus marketplace, listings, authentication, and real-time chat
route: /projects/commonroom
---

## Overview

CommonRoom is a campus marketplace that allows students to list items for selling, renting, borrowing, or giving away. The project combines listing discovery with real-time in-app conversations.

Shivangini's portfolio lists the role **Full Stack Engineer** for CommonRoom. The project is categorized as **Full Stack**.

## Problem Being Addressed

The application provides a campus-oriented place to publish, search, and manage item listings. It also connects prospective buyers or borrowers with listing owners through conversations and messages.

## Main Features

- Users can create listings and retrieve, edit, or delete their own listings.
- Listings store a title, description, price, category, listing type, condition, academic programme, year, seller, campus, image URL, and timestamps.
- Listing discovery supports category filtering, title search, and pagination.
- Pagination is configured for nine listings per page.
- Users can favourite listings.
- Users can view their own listings and their favourite listings.
- Conversations are associated with listings and include participants and messages.
- REST endpoints support conversation creation and retrieval and message-history access.
- Real-time messaging is handled with Django Channels and WebSockets.

## Technology Stack

- Next.js frontend
- Django REST Framework backend
- PostgreSQL database
- Django Channels
- WebSockets
- Cloudinary
- JSON Web Token (JWT) authentication

## Data Model

A listing includes item and seller-related fields such as title, description, price, category, listing type, condition, academic programme, year, campus, seller, image URL, and timestamps.

Conversations are associated with listings. They have participants and messages. Messages belong to the conversation and are persisted to the database.

## Backend Architecture

The backend uses Django REST Framework for listing, favourite, conversation, and message REST operations. Listing endpoints support category filtering and title search, and listing pages use server-side pagination.

The favourite-serializer implementation precomputes a set of favourite listing IDs. This avoids adding an extra database query per listing on the listing-list endpoint.

## Authentication and Authorisation

The frontend Axios client attaches JWT access tokens to requests. After a 401 response, it attempts to refresh the access token and retry the request.

This is implemented token-refresh retry behaviour and may not succeed in every scenario.

For real-time chat, the WebSocket consumer validates an access JWT and verifies that the connecting user is a participant in the conversation. The server then adds the connection to the relevant conversation channel group.

Some listing endpoints allow anonymous access. Listing modification is restricted to the user's own listings. The implementation does not establish a role-based access-control system.

## Real-Time Messaging Flow

1. A user connects to the Django Channels WebSocket consumer.
2. The consumer validates the access JWT.
3. The consumer verifies that the user is a participant in the requested conversation.
4. A message is saved to the database.
5. The message is broadcast to the conversation's channel group.
6. REST endpoints remain available for conversation retrieval and message history.

## Image Upload Flow

Listing image uploads use Cloudinary. The listing data stores the resulting image URL rather than a local image file.

## Performance Considerations

Listing-list favourite state is fetched as a precomputed set for the page rather than queried independently for each listing. This is a specific efficiency improvement in that endpoint.

The production settings inherit the base settings' in-memory Django Channels channel layer. This is not production-scalable across multiple application instances; shared channel infrastructure would be required for that deployment pattern.

The conversation-list endpoint performs unread-message counts per conversation. It is not valid to claim that every endpoint avoids N+1-style query behaviour.

## Known Limitations

- The implemented channel layer is in-memory and is not sufficient to claim horizontal real-time messaging scalability.
- The conversation-list unread-count implementation can perform work proportional to the number of conversations returned.
- JWT refresh is retry-based and may not succeed in every scenario.
- Not every listing endpoint requires authentication.

## Project Links

The case study is at `/projects/commonroom`. The source repository is https://github.com/shivanginigupta573-dev/commonroom, and the live project is https://commonroom-five.vercel.app/.
