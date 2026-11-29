## NNACT Pro: User Stories (Market-Ready Product)

Imagine NNACT Pro as a finished product used daily by repair businesses in Cameroon and across Africa. Priorities: P0 is needed for the first paying shops and the YC demo, P1 is version 1 within about six months, P2 comes later. This list does not say which stories are already built. Run a coverage audit against the codebase to find out.

## Personas

- Owner: runs the company (organization level).

- Branch manager: runs one branch.

- Dispatcher: assigns and schedules work.

- Secretary: front desk, billing and phone intake.

- Field technician: does the repair.

- Customer: requests and pays for service.

- Platform operator: the NNACT team running the SaaS.

- AI agents: act only under their own limited permissions.


## 1. Onboarding and tenancy (ONB)

- ONB-01 (P0) As an owner, I want to create my company account with a first "Main Branch", so that I can start without a sales call.

- ONB-02 (P0) As an owner, I want to invite staff by phone or email and assign a role, so that each person only sees what they need.

- ONB-03 (P1) As an owner, I want to add branches and give each user access to all or specific branches, so that I can grow without mixing data.

- ONB-04 (P1) As an owner, I want a guided setup (services, labor rates, hours, service areas, payment methods), so that the system fits my business on day one.

- ONB-05 (P1) As an owner, I want to import customers and past jobs from a spreadsheet, so that I don't start from zero.


- ONB-06 (P1) As an owner, I want a sample-data mode, so that my team can practice without touching real records.

- ONB-07 (P2) As an owner, I want to switch between several companies I own from one login, so that I can manage them all.

## 2. Customer intake (INT)

- INT-01 (P0) As a customer, I want to describe my problem by WhatsApp message, voice note or photo in my own language, so that I don't need to call or fill a form.

- INT-02 (P0) As a dispatcher, I want each message turned into a draft job with confidence flags, so that I only review and approve.

- INT-03 (P0) As a customer, I want a short, polite follow-up question if details are missing, so that my request is complete.

- INT-04 (P0) As a secretary, I want to log a phone call as a job in under a minute, so that phone and walk-in customers are not lost.

- INT-05 (P0) As a dispatcher, I want safety words (sparks, gas, smoke) to raise an immediate alert, so that dangerous jobs are handled first.

- INT-06 (P1) As a customer, I want to share a location pin or a landmark description, so that the technician finds my house.

- INT-07 (P1) As a customer, I want a public request link or form for the business, so that I can ask for service without WhatsApp.

- INT-08 (P1) As a secretary, I want repeat customers recognized by phone number with their history, so that I don't re-enter details.

- INT-09 (P2) As an owner, I want spam and duplicate requests filtered, so that the queue stays clean.

## 3. Jobs and dispatch (JOB)

- JOB-01 (P0) As a dispatcher, I want a board of jobs by status (draft, lead, scheduled, in progress, completed), so that I see the whole day.

- JOB-02 (P0) As a dispatcher, I want to schedule a visit and assign a technician, so that the customer gets a time.

- JOB-03 (P0) As a dispatcher, I want conflicts and double bookings flagged, so that technicians are not overloaded.

- JOB-04 (P0) As a technician, I want a notification when a job is assigned to me, so that I know where to go.

- JOB-05 (P0) As a dispatcher, I want ranked technician suggestions with reasons, so that assignment is faster and fairer.


- JOB-06 (P1) As a dispatcher, I want to send a second technician or reassign a job, so that complex work gets the right people.

- JOB-07 (P1) As a dispatcher, I want return visits and callbacks linked to the original job, so that history stays connected.

- JOB-08 (P1) As a dispatcher, I want a map or area view of today's jobs, so that routes are sensible.

- JOB-09 (P1) As an owner, I want priorities and response-time targets, so that urgent jobs are not forgotten.

- JOB-10 (P2) As a dispatcher, I want maintenance contracts to create recurring jobs automatically, so that regular customers are served on time.

## 4. Technician field experience (TEC)

- TEC-01 (P0) As a technician, I want my day's route and job details on my phone, so that I don't rely on phone calls.

- TEC-02 (P0) As a technician, I want to update status in one tap (on the way, arrived, working, done), so that the office always knows.

- TEC-03 (P0) As a technician, I want to add photos and voice notes to a job, so that I document without typing.

- TEC-04 (P0) As a technician, I want to keep working offline and sync when the network returns, so that poor connectivity doesn't stop me.

- TEC-05 (P1) As a technician, I want a checklist per job type (AC install, fridge repair, wiring), so that nothing is missed.

- TEC-06 (P0) As a technician, I want to log a purchase by photographing the receipt, so that parts costs and prices are captured automatically.

- TEC-07 (P1) As a technician, I want to request parts, tools or a second technician from the field, so that I can finish the job.

- TEC-08 (P1) As a technician, I want a voice-first assistant that answers repair questions and fills in notes, so that I work faster on site.

- TEC-09 (P1) As a technician, I want the customer's confirmation or signature, so that completion is proven.

- TEC-10 (P2) As a technician, I want to see my completed jobs and commission, so that I trust the system.

## 5. Estimates and price book (EST)

- EST-01 (P0) As a dispatcher, I want to create an estimate with labor, parts and transport lines, so that the customer knows the cost.


- EST-02 (P0) As a dispatcher, I want an AI-drafted quote built only from real, dated prices, with a range and sources, so that I quote fast and accurately.

- EST-03 (P0) As a dispatcher, I want lines with no known price marked "needs manual price", so that nothing is invented.

- EST-04 (P0) As a dispatcher, I want to approve or edit a proposal before the customer sees it, so that I stay in control.

- EST-05 (P0) As an owner, I want to set labor rates, transport zones and diagnostic fees, so that quotes follow my pricing.

- EST-06 (P1) As a dispatcher, I want to offer options (basic, standard, premium) on an estimate, so that customers can choose.

- EST-07 (P1) As an owner, I want stale prices flagged and easy to confirm, so that my price book stays trustworthy.

- EST-08 (P1) As a customer, I want to approve or decline an estimate by WhatsApp or the portal, so that work can start quickly.

- EST-09 (P2) As an owner, I want price trends per part and shop over time, so that I negotiate and buy better.

## 6. Parts and sourcing (PRT)

- PRT-01 (P1) As a technician, I want a shopping list per job, so that I buy everything in one trip.

- PRT-02 (P1) As a technician, I want the best shop for each item by price and stock, so that I waste less time on the road.

- PRT-03 (P1) As an owner, I want a shop directory with contacts and locations, so that sourcing knowledge belongs to the company.

- PRT-04 (P1) As a secretary, I want to confirm stock with shops through templated WhatsApp messages, so that trips are not wasted.

- PRT-05 (P1) As an owner, I want simple inventory for common parts and tools, so that I restock before they run out.

- PRT-06 (P2) As an owner, I want purchase orders and supplier credit tracking, so that I know what I owe.

## 7. Invoicing and payments (PAY)

- PAY-01 (P0) As a secretary, I want an invoice generated from the approved estimate and actual work, so that billing is quick.

- PAY-02 (P0) As a customer, I want to pay by mobile money (MTN MoMo, Orange Money), so that I can pay without cash.


- PAY-03 (P0) As a technician or secretary, I want to record cash payments, so that all money is in one place.

- PAY-04 (P0) As an owner, I want unpaid and overdue invoices listed, so that I can collect.

- PAY-05 (P1) As a customer, I want deposits and partial payments, so that large jobs are affordable.

- PAY-06 (P1) As a customer, I want a receipt by WhatsApp or SMS, so that I have proof of payment.

- PAY-07 (P1) As an owner, I want polite automated payment reminders with limits, so that I chase less.

- PAY-08 (P1) As an owner, I want expenses and supplier bills recorded against jobs, so that I know the real margin.

- PAY-09 (P2) As an owner, I want refunds and credit notes with approval and an audit trail, so that corrections are controlled.

- PAY-10 (P2) As an owner, I want tax-ready exports for my accountant, so that bookkeeping is easy.

## 8. Customer portal and communication (CUS)

- CUS-01 (P0) As a customer, I want status updates on my job (assigned, on the way, done), so that I'm not left guessing.

- CUS-02 (P1) As a customer, I want a portal showing my jobs, estimates, invoices and receipts, so that I have one place for everything.

- CUS-03 (P1) As a customer, I want to rebook or request a callback in one tap, so that follow-ups are easy.

- CUS-04 (P1) As a customer, I want to rate a completed job and leave feedback, so that quality improves.

- CUS-05 (P1) As a customer, I want replies in English, French or Pidgin, so that I feel understood.

- CUS-06 (P2) As a customer, I want to see the warranty status of each repair, so that I know what is covered.

## 9. Quality, warranty and callbacks (QLT)

- QLT-01 (P1) As an owner, I want ratings and complaints tracked per technician and job type, so that I coach and reward fairly.

- QLT-02 (P1) As an owner, I want callbacks and repeat failures flagged with a likely cause, so that I fix root problems.


- QLT-03 (P1) As a dispatcher, I want warranty terms attached to each job, so that claims are quick to validate.

- QLT-04 (P1) As a branch manager, I want completion checks or random follow-up calls, so that quality is verified.

- QLT-05 (P2) As an owner, I want before-and-after photos required for chosen job types, so that disputes are rare.

## 10. AI agents and automation (AGT)

- AGT-01 (P0) As an owner, I want an "agent office" showing each agent's status, current task, queue, cost and logs, so that I trust what runs.

- AGT-02 (P0) As an owner, I want to pause any agent instantly with a reason, so that I can stop a problem.

- AGT-03 (P0) As a dispatcher, I want every agent output to be a draft I approve, so that no customer sees unreviewed work.

- AGT-04 (P0) As an owner, I want per-agent permissions and daily cost caps, so that agents cannot exceed their role or budget.

- AGT-05 (P1) As an owner, I want to see how often agent suggestions are accepted, edited or rejected, so that I know when to trust them more.

- AGT-06 (P1) As an owner, I want a shadow mode that compares agent suggestions with real decisions before they go live, so that I roll out safely.

- AGT-07 (P1) As a dispatcher, I want to see why an agent suggested something, so that I can judge it quickly.

- AGT-08 (P1) As an owner, I want every agent action in an audit log, so that I can investigate any outcome.

- AGT-09 (P2) As an owner, I want to turn each agent on or off per branch, so that I adopt them gradually.

## 11. Growth and marketing (GRW)

- GRW-01 (P1) As an owner, I want customers segmented by service and last visit, so that I can target campaigns.

- GRW-02 (P1) As an owner, I want WhatsApp and SMS campaigns with opt-out and suppression, so that I market responsibly.

- GRW-03 (P1) As an owner, I want seasonal reminders (such as AC servicing before the hot season), so that I create repeat work.

- GRW-04 (P1) As an owner, I want AI help writing posts and articles in my brand voice, so that marketing takes minutes.


- GRW-05 (P2) As an owner, I want to track where customers heard of me, so that I invest in channels that work.

- GRW-06 (P2) As an owner, I want to request and showcase reviews, so that new customers trust me.

## 12. Reporting and insights (RPT)

- RPT-01 (P0) As an owner, I want a "today at a glance" view (visits, leads, in progress, to invoice, outstanding), so that I can run the day.

- RPT-02 (P0) As an owner, I want profit per job and per job type, so that I know what makes money.

- RPT-03 (P1) As an owner, I want technician performance (jobs, time, callbacks, ratings), so that I manage fairly.

- RPT-04 (P1) As an owner, I want branch comparison and consolidated company reports, so that I see the whole business.

- RPT-05 (P1) As an owner, I want cash flow and receivables forecasts, so that I can plan.

- RPT-06 (P2) As an owner, I want custom reports with CSV and PDF export, so that I can share data.

## 13. Security, privacy and trust (SEC)

- SEC-01 (P0) As an owner, I want role-based access enforced on the server, so that staff only reach what they should.

- SEC-02 (P0) As an owner, I want one company's data completely invisible to others, so that I can trust the platform.

- SEC-03 (P0) As an owner, I want an audit log of sensitive actions, so that I can see who did what.

- SEC-04 (P1) As an owner, I want two-step login for owners and managers, so that accounts are safer.

- SEC-05 (P1) As a customer, I want my data exported or deleted on request, so that my privacy is respected.

- SEC-06 (P1) As an owner, I want automatic backups with tested restores, so that I never lose business data.

- SEC-07 (P1) As an owner, I want to manage sessions and devices, so that I can remove a lost phone.

- SEC-08 (P2) As an owner, I want data retention settings, so that I keep only what I need.


## 14. Reliability and experience (REL)

- REL-01 (P0) As any user, I want loading states that match the page layout, so that the app feels fast.

- REL-02 (P0) As any user, I want failed requests retried automatically when it is safe, and a clear message with a retry button when it is not, so that bad networks do not break my work.

- REL-03 (P0) As any user, I want errors that say what happened and what to do next, with a reference code for support, so that I'm never stuck.

- REL-04 (P0) As a technician, I want unsaved work kept safe on my phone and sent later, so that I never lose a note or photo.

- REL-05 (P1) As any user, I want the app to stay responsive on slow mobile data, so that it works in the field.

- REL-06 (P1) As an owner, I want a status page and incident notices, so that I know when the platform has problems.

- REL-07 (P1) As a platform operator, I want monitoring and alerts for errors, slow requests and queue backlogs, so that I fix problems before customers notice.

- REL-08 (P2) As a user, I want an installable app experience on my phone (PWA), so that it feels native.

## 15. Platform business (SAS)

- SAS-01 (P0) As a platform operator, I want to create and manage company accounts, so that I can onboard pilot customers.

- SAS-02 (P1) As an owner, I want a free trial and clear plans with usage limits, so that I can try before I pay.

- SAS-03 (P1) As an owner, I want to pay my subscription by mobile money or card, so that billing fits my market.

- SAS-04 (P1) As a platform operator, I want usage and cost per company (including AI spend), so that pricing is profitable.

- SAS-05 (P1) As an owner, I want in-app help, a searchable FAQ and a way to contact support, so that I can solve problems fast.

- SAS-06 (P1) As a platform operator, I want to support a customer through audited, time-limited access, so that I can help without risking their data.

- SAS-07 (P2) As a platform operator, I want feature flags per company, so that I can roll out changes gradually.


## 16. Integrations (INTG)

- INTG-01 (P0) As an owner, I want to connect my WhatsApp Business number, so that customers reach the business where they already are.

- INTG-02 (P0) As an owner, I want mobile money collection connected, so that payments reconcile automatically.

- INTG-03 (P1) As an owner, I want an SMS fallback for customers without WhatsApp, so that everyone is reachable.

- INTG-04 (P1) As an owner, I want accounting exports or integrations, so that my accountant gets clean data.

- INTG-05 (P2) As a developer, I want a documented API and webhooks, so that I can connect other tools.

- INTG-06 (P2) As an owner, I want calendar sync for staff, so that schedules show in tools they already use.

## 17. Localization and accessibility (LOC)

- LOC-01 (P0) As a user, I want the app in English and French, so that my whole team can use it.

- LOC-02 (P0) As a user, I want amounts in FCFA with local formats and my time zone, so that numbers are correct.

- LOC-03 (P1) As a customer, I want messages understood and answered in my language, including Pidgin, so that communication is natural.

- LOC-04 (P1) As a user with low vision or a small screen, I want readable contrast, keyboard access and responsive layouts, so that I can use every feature.

- LOC-05 (P2) As a user, I want a local language beyond English and French, so that more people can adopt the product.

## Definition of done for every story

- Role-based access and organization or branch scoping enforced on the server, and tested.

- Loading, empty, error and offline states designed.

- Retry and backoff rules from the reliability standard applied.

- Audit log for sensitive actions, with no secrets or customer contact details in logs.

- Works on a phone on slow data, with English and French text.

- Tests: unit, API and a UI smoke test for the key flow.


- AI outputs are drafts, validated against a schema, approved by a human and cost- capped.
