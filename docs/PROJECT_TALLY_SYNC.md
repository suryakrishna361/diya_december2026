# DIYA × Tally Sync — The Complete Vision

**Document Purpose:** This document explains everything about the Tally Sync feature for DIYA — from scratch. No prior knowledge of Tally, accounting, or software is assumed. Any person who reads this document should fully understand what we are trying to build, why it matters, and how it will change lives.

**Author:** DIYA Product Team  
**Status:** Vision & Implementation Roadmap  
**Last Updated:** December 2026

---

## Table of Contents

1. [Understanding the World We Are Building For](#1-understanding-the-world-we-are-building-for)
2. [What is Tally?](#2-what-is-tally)
3. [What is DIYA?](#3-what-is-diya)
4. [The Problem — The Double Life of a Wholesaler](#4-the-problem--the-double-life-of-a-wholesaler)
5. [The Solution — DIYA × Tally Sync](#5-the-solution--diya--tally-sync)
6. [The 11 Golden Features](#6-the-11-golden-features)
7. [How Tally Sync Works Technically (Simple Explanation)](#7-how-tally-sync-works-technically-simple-explanation)
8. [Prerequisites Before Building](#8-prerequisites-before-building)
9. [Implementation Phases](#9-implementation-phases)
10. [The Competitive Advantage](#10-the-competitive-advantage)
11. [The One-Line Vision](#11-the-one-line-vision)

---

## 1. Understanding the World We Are Building For

### Who is Our User?

Imagine a man named **Ramesh**. He runs a wholesale shop in a small town in Andhra Pradesh — let us say Nellore. He sells groceries, soaps, detergents, biscuits, oil, and other daily-use items. He has around **800 to 1200 different products** in his shop.

Every single day, Ramesh gets calls and WhatsApp messages from 30 to 60 retailers — small kirana shop owners from surrounding villages and towns — who want to place orders. Some want 10 boxes of Surf Excel. Some want 50 packets of biscuits. Some want oil, some want soap.

Ramesh's daily routine looks like this:

```
6:00 AM  — Opens shop, checks stock manually
7:00 AM  — First retailers start arriving or calling
8:00 AM  — Starts writing orders on paper
10:00 AM — Workers start packing orders
12:00 PM — Ramesh sits down at computer and opens Tally
           — Manually types every single order as a "bill" in Tally
           — 30 orders × 5 minutes each = 2.5 hours just typing
3:00 PM  — Dispatches deliveries
4:00 PM  — Collects payments, records in Tally manually
6:00 PM  — Checks who owes money by looking at a physical register
7:00 PM  — Closes shop, exhausted
```

Ramesh is not an exception. **This is the daily life of hundreds of thousands of wholesalers across India.** They are hard-working, smart businesspeople who are drowning in paperwork and manual work — not because they are inefficient, but because no tool has been built for them properly.

DIYA is being built for Ramesh.

---

## 2. What is Tally?

### Simple Explanation

Tally is a **software for accounting and business management** that runs on a Windows computer. It was created by an Indian company called Tally Solutions, based in Bangalore.

Think of Tally as a **very powerful digital register book** for a business. Instead of maintaining paper registers for sales, purchases, payments, and stock — everything goes into Tally.

Tally has been around since 1988. Almost **every single business in India that does accounting uses Tally.** It is not an exaggeration — it is the most widely used business software in India, more than any other. Chartered accountants in India are trained in Tally. When a business hires an accountant, the accountant knows Tally.

### What Does Ramesh Use Tally For?

| What Ramesh Does in Tally | Simple Meaning |
|---|---|
| **Sales Voucher / Bill** | Every time Ramesh sells goods to a retailer, he creates a "bill" in Tally. This records who bought what, how much, what GST was charged. |
| **Receipt Voucher** | When Ramesh receives payment from a retailer, he records it in Tally as a "receipt." |
| **Stock Item** | Every product Ramesh sells is a "Stock Item" in Tally — with its name, unit of measurement, HSN code, and tax rate. |
| **Party Ledger** | Every retailer (customer) Ramesh deals with has a "ledger" in Tally. This tracks how much each retailer owes him. |
| **Stock Balance** | How many units of each product he currently has. |
| **Outstanding Report** | A report showing who owes him money and how much. |
| **GSTR-1** | A monthly government tax report that Tally generates automatically from all the sales bills. |
| **Day Book** | A list of every single transaction that happened on a given day. |
| **Balance Sheet / P&L** | Financial summary of the entire business — profit, loss, assets, liabilities. |

### Why Does Everyone Use Tally and Not Something Else?

1. **It handles Indian GST perfectly** — Tally was updated for GST when it was introduced in 2017 and handles all GST calculations, HSN codes, and return filing.
2. **Every accountant in India knows Tally** — Training is everywhere, it is a standard.
3. **It works offline** — No internet needed. Works even in small towns with poor connectivity.
4. **It is trusted** — 35+ years of use. Businesses trust it with their money.
5. **Government accepts Tally reports** — GST returns generated by Tally are accepted directly.

### What is an HSN Code?

HSN stands for **Harmonized System of Nomenclature**. It is a **standard code that every product in the world has been assigned** by the government for taxation purposes.

For example:
- Soap → HSN code **3401**
- Biscuits → HSN code **1905**
- Refined oil → HSN code **1512**

When creating a GST invoice, the HSN code of every product must be written. This is a government requirement. Without the correct HSN code, the invoice is not legally valid.

Ramesh knows his products. But does he know the HSN code for all 1000 of them? Almost certainly not. He looks them up when needed, or his accountant handles it.

**Key insight:** Ramesh already has all his products entered in Tally — with their correct HSN codes — because his accountant set it up years ago. This is a goldmine of data that DIYA can use.

### What is a GST Rate?

GST (Goods and Services Tax) is the tax charged on every product sold in India. Different products have different GST rates:

- Some essential items: 0% (no tax)
- Household goods: 5%
- Processed foods: 12%
- Electronics, services: 18%
- Luxury items: 28%

For a tax invoice to be correct, the right GST rate must be applied to each product. Ramesh's Tally already has the correct GST rate for every product because his accountant configured it.

---

## 3. What is DIYA?

DIYA is a **B2B wholesale ordering platform** built for the Indian market. It has three parts:

1. **Mobile App (for Retailers)** — Retailers like small kirana shop owners can browse Ramesh's products, place orders, and track deliveries from their phone.

2. **Web Dashboard (for Wholesalers like Ramesh)** — Ramesh can see incoming orders, approve them, track delivery, manage his product catalog, see payment status, and manage his Khatabook (account book).

3. **Backend Server** — The engine that connects everything together, stores data, and handles all business logic.

### What DIYA Already Does Well

- Retailers can place orders from their phone
- Ramesh can approve, pack, dispatch, and deliver orders
- Payments are tracked
- A digital Khatabook shows who owes how much
- Analytics show which products are selling, which retailers are most valuable
- Invoice generation with GST calculation per line item

### What DIYA Cannot Do Alone (The Gap)

DIYA lives in its own world. Tally lives in its own world. They do not talk to each other.

This means Ramesh, after approving an order on DIYA, still has to **open Tally and type the same bill manually.** He is doing the same work twice. DIYA has not solved his biggest time problem.

**Tally Sync is the bridge that connects DIYA and Tally.** Once built, Ramesh's work in DIYA automatically reflects in Tally without him doing anything extra.

---

## 4. The Problem — The Double Life of a Wholesaler

### The Pain of Double Entry

This is the most important concept to understand. It is called **"double entry"** — not in the accounting sense, but in the practical sense: doing the same work twice in two different places.

Here is Ramesh's reality without DIYA-Tally Sync:

```
Step 1: Retailer places order on DIYA mobile app
Step 2: Ramesh approves order on DIYA dashboard ✓

Step 3: Ramesh opens Tally
Step 4: Ramesh types the same order again as a sales bill in Tally
        — Types retailer name
        — Types each product one by one
        — Types quantity
        — Tally calculates GST
        — Saves bill
        
Step 5: Ramesh delivers goods

Step 6: Retailer pays via UPI
Step 7: Ramesh confirms payment on DIYA ✓

Step 8: Ramesh opens Tally
Step 9: Ramesh types the same payment again as a receipt in Tally
        — Types retailer name
        — Types amount
        — Types payment mode
        — Saves receipt

Step 10: Stock is deducted in DIYA ✓

Step 11: Ramesh opens Tally
Step 12: Ramesh manually adjusts stock in Tally
         (or his accountant does it at month end, which is even worse)
```

**Every transaction is done minimum twice.** For 30-50 transactions per day, this is 2-4 hours of pure repetitive typing. Every single day.

### The Cost of This Problem

| Cost | Reality |
|---|---|
| **Time** | 2-4 hours per day wasted on duplicate data entry |
| **Errors** | Manual typing = mistakes. Wrong amounts, wrong products, wrong customer names |
| **Delay** | Bills are created in Tally hours or days after the actual sale |
| **GST errors** | If Tally data is wrong, GST filing is wrong. This can cause government notices |
| **Stress** | Ramesh or his accountant is constantly worried about whether Tally is up to date |
| **Cost** | Many wholesalers pay an accountant ₹8,000-15,000/month just to do this data entry |

### The Month-End Nightmare

At the end of every month, Ramesh must file his GST return (GSTR-1) with the government. This lists every single sale he made that month — buyer's GSTIN, invoice number, amount, GST charged.

If Tally is not updated daily, month-end becomes a nightmare. The accountant sits for 2-3 days reconciling DIYA data with Tally data, finding discrepancies, correcting errors. 

**This happens every single month, forever, until the problem is solved.**

---

## 5. The Solution — DIYA × Tally Sync

### The Core Idea

> **What Ramesh does once in DIYA should automatically appear in Tally. He should never have to touch Tally for day-to-day operations.**

Tally becomes the **backend accounting engine** that runs silently in the background. DIYA becomes the **operational interface** that Ramesh and his retailers use daily. The two systems talk to each other automatically.

```
BEFORE (without sync):
Retailer → DIYA → [GAP] → Ramesh manually types → Tally

AFTER (with sync):
Retailer → DIYA → [AUTOMATIC BRIDGE] → Tally
                  (nothing manual)
```

### How Is This Technically Possible?

Tally has a hidden superpower that most people don't know about. It has a built-in **HTTP XML server** running on port 9000 of the local computer. This means any other software can send data to Tally or request data from Tally using standard internet protocols — the same way websites communicate.

Think of it like this: Tally has a small post office window inside it. You can slide a letter through the window (send data), and Tally will process it and slide back a response. This post office window is always open as long as Tally is running.

DIYA uses this post office window to:
- **Read** from Tally: "Give me all your stock items" → Tally sends back product list
- **Write** to Tally: "Here is a new sales bill" → Tally creates the bill automatically

### The Architecture (How the Bridge Works)

There is one important challenge: DIYA's server lives on the cloud (a computer in Google's data center). Tally lives on Ramesh's local Windows computer in his shop. The cloud server cannot directly reach Ramesh's local computer.

**The solution:** The DIYA dashboard (the web page Ramesh opens in his browser) runs on Ramesh's own computer. It CAN reach Tally at localhost:9000. So:

```
Tally (Ramesh's PC, port 9000)
        ↕ 
DIYA Dashboard (browser on Ramesh's PC)
        ↕
DIYA Backend (cloud server)
        ↕
Database (stores everything)
```

The dashboard acts as the intelligent bridge. It reads from local Tally and sends to cloud DIYA, or receives from cloud DIYA and writes to local Tally. This requires no installation of any additional software. It works through the browser.

**Prerequisite for this to work:** Tally must be **open and running** on Ramesh's PC when sync happens. This is almost always true during business hours.

---

## 6. The 11 Golden Features

These are the 11 features we are committing to build. Each one is explained from zero — what the problem is, what the solution is, and what life looks like before and after.

---

### Feature 1 — Product Catalog Import in One Click

#### What is a Product Catalog?

A product catalog is simply a list of all the products a wholesaler sells. For Ramesh, this means 1000 products. Each product has:
- Name (e.g., "Medimix Soap 75g")
- Unit (e.g., "piece" or "box")
- Selling price (e.g., ₹100)
- HSN code (e.g., 3401)
- GST rate (e.g., 5%)
- Current stock quantity (e.g., 500 pieces)

#### The Problem Without This Feature

For Ramesh to start using DIYA, he must add all his products to DIYA's product catalog. Without Tally sync, this means:
- Ramesh or his assistant sits at the computer
- Opens DIYA
- Clicks "Add Product"
- Types product name, price, unit, HSN code, GST rate, stock — for each product
- Repeats 1000 times
- **Time required: approximately 3-5 days of non-stop data entry**

Nobody will do this. This is the single biggest reason a wholesale app fails to get adopted.

#### The Solution With Tally Sync

Ramesh already entered all his products in Tally years ago — with correct HSN codes, correct GST rates, correct units, correct prices. His accountant made sure everything is right because the accountant uses it for GST filing.

With one click on DIYA:
1. DIYA dashboard connects to Tally on Ramesh's computer
2. Sends request: "Give me all Stock Items"
3. Tally responds with complete list of all 1000 products
4. DIYA reads: name, HSN code, GST rate, unit, rate, current stock quantity
5. Creates all 1000 products in DIYA catalog automatically
6. **Total time: 2 minutes**

#### Life Before vs After

| Before | After |
|---|---|
| 3-5 days of manual typing | 2 minutes |
| Risk of typing errors in HSN codes | Exact data from Tally, zero errors |
| Accountant must be consulted for HSN codes | Automatic, no consultation needed |
| Wholesaler delays adopting DIYA | Wholesaler is fully onboarded same day |

#### Prerequisites

- Tally must be installed and running on the wholesaler's Windows computer
- Products must already be entered in Tally (this is true for any active business using Tally)
- Tally's HTTP server (port 9000) must be enabled (it is enabled by default in Tally ERP 9 and TallyPrime)

---

### Feature 2 — Automatic Stock Sync (Tally Stock → DIYA Stock)

#### What is Stock Sync?

Ramesh has 500 boxes of Surf Excel today. Tomorrow morning, a truck arrives from the manufacturer and delivers 200 more boxes. Now he has 700 boxes.

Currently, Ramesh's accountant enters this purchase in Tally. But DIYA still shows 500 boxes because nobody told DIYA about the new delivery. So retailers browsing DIYA see wrong availability.

Stock sync means: **whenever stock changes in Tally, DIYA automatically reflects the same change.**

#### The Problem Without This Feature

- DIYA shows wrong stock numbers to retailers
- Retailer places an order for 100 boxes of a product that Ramesh actually has 0 boxes of (because he sold out and DIYA doesn't know)
- Ramesh has to manually update stock in DIYA after every purchase — more double work
- Retailers lose trust in DIYA's stock information

#### The Solution With Tally Sync

Two approaches:

**A) On-demand sync:** Ramesh clicks "Sync Stock from Tally" once a day (morning). DIYA fetches current stock quantities for all products from Tally and updates everything. Takes 30 seconds.

**B) Trigger-based sync:** After any purchase entry in Tally, Tally sync is triggered automatically. DIYA updates in real time.

We will implement **A first** (simpler, works immediately), then **B** (more advanced).

#### Life Before vs After

| Before | After |
|---|---|
| Stock in DIYA is always outdated | Stock in DIYA reflects reality |
| Retailers order unavailable products | Retailers see accurate availability |
| Ramesh manually updates stock | One click updates everything |
| Trust in platform is low | Trust in platform is high |

#### Prerequisites

- Feature 1 (Product import) must be complete — products must exist in DIYA to update stock on them
- Products in DIYA must be matched to Tally Stock Items (by name or SKU)

---

### Feature 3 — Existing Retailer (Customer) Import

#### What is a Party in Tally?

In Tally language, a "party" means a business you deal with. For Ramesh, all his retailers (the small kirana shop owners he sells to) are parties in Tally. Specifically, they are under a category called **"Sundry Debtors"** — which means people who owe him money.

Each party in Tally has:
- Business name (e.g., "Raja Traders")
- Contact person name
- Address
- Phone number
- GSTIN (if they are GST registered)
- Current outstanding balance (how much they owe Ramesh)

#### The Problem Without This Feature

If Ramesh has been doing business for 10 years, he has 150 retailers as parties in Tally. To move them to DIYA, someone has to add each retailer manually. That is hours of work. And the data already exists perfectly in Tally.

#### The Solution With Tally Sync

One click imports all Sundry Debtors from Tally into DIYA as retailers. Name, address, phone — all filled automatically.

**Important note:** The retailer still needs to download the DIYA app and create their own account. The import creates a "pre-registered" retailer profile that gets linked when the retailer signs up and sends a connection request.

#### Life Before vs After

| Before | After |
|---|---|
| Re-enter 150 retailers manually | Import all in 2 minutes |
| Risk of wrong phone numbers | Exact data from Tally |
| Start relationship history from zero | Existing relationship recognized |

#### Prerequisites

- Feature 1 must be complete (Tally connection established)
- Retailers must exist in Tally as Sundry Debtors

---

### Feature 4 — Opening Balance Sync

#### What is an Opening Balance?

Ramesh has been selling to Raja Traders for 5 years. As of today, Raja Traders owes Ramesh ₹12,500. This is their **outstanding balance** — money owed from past transactions.

When Ramesh starts using DIYA today, DIYA thinks Raja Traders owes ₹0 — because DIYA has no history. So the Khatabook (account book) in DIYA starts completely wrong.

#### The Problem Without This Feature

- DIYA Khatabook shows ₹0 outstanding for all retailers from day 1
- Reality is different — many retailers owe Ramesh significant amounts
- Ramesh cannot use DIYA's Khatabook for real collections because the data is wrong
- Trust in DIYA's financial data is zero

#### The Solution With Tally Sync

During onboarding, DIYA reads the **outstanding balance of each party** from Tally and creates opening ledger entries in DIYA. From day one, DIYA's Khatabook reflects the real financial position.

A special "Opening Balance" entry is created in DIYA's ledger for each retailer who has an existing outstanding. This is tagged as "Pre-DIYA Balance" so it is clearly distinguished from future orders.

#### Life Before vs After

| Before | After |
|---|---|
| DIYA Khatabook is useless from day 1 | DIYA Khatabook is accurate from day 1 |
| Cannot track existing dues in DIYA | All existing dues visible in DIYA |
| Wholesaler maintains two systems | One system reflects full reality |
| Adoption of Khatabook feature is blocked | Adoption is immediate |

#### Prerequisites

- Feature 3 (Retailer import) must be complete so retailers exist in DIYA
- Tally outstanding report must be accessible via XML API

---

### Feature 5 — Zero Double-Entry Billing (DIYA → Tally, Auto Sales Voucher)

#### What is a Sales Voucher?

When Ramesh sells goods to a retailer, he creates a **bill** (also called a sales voucher in Tally). This bill records:
- Who bought (retailer name and GSTIN)
- What was bought (each product with quantity)
- How much it cost (price per item)
- GST charged (CGST and SGST per item)
- Total amount
- Invoice number

This bill is a legal document. The government requires it for GST compliance. It must be created for every single sale.

#### The Current Pain (Without This Feature)

Ramesh approves an order on DIYA. Order #DIYA-0045, 15 items, retailer "Suresh Agencies," total ₹8,500.

Then Ramesh must open Tally and **type the exact same information again:**
- Select party: Suresh Agencies
- Select Sales ledger
- Add item 1: Surf Excel 1kg, 5 pieces, ₹200 each, 5% GST
- Add item 2: Medimix Soap, 10 pieces, ₹100 each, 5% GST
- ... continue for all 15 items
- Save

This takes 5-8 minutes per order. Ramesh does 30-50 orders per day. That is **2.5 to 4 hours every single day** spent just retyping data that already exists in DIYA.

**Over a year:** 300 working days × 3 hours = **900 hours wasted per year** on pure data duplication. That is **37.5 full 24-hour days** of Ramesh's life gone every year.

#### The Solution With Tally Sync

When Ramesh approves and delivers an order on DIYA:

1. DIYA automatically prepares the XML for a Tally sales voucher
2. DIYA dashboard (running on Ramesh's PC) sends this XML to Tally at localhost:9000
3. Tally creates the sales voucher automatically
4. Tally assigns an invoice number
5. DIYA records that the Tally export is done

**Ramesh does not touch Tally. Not once. Not ever, for day-to-day billing.**

The XML sent to Tally includes everything:
- Retailer's party name (matches the ledger in Tally)
- Each product (matches the stock item in Tally)
- Quantity, price, taxable value
- CGST and SGST per item
- Grand total
- Invoice date

#### Life Before vs After

| Before | After |
|---|---|
| 2.5-4 hours daily on billing in Tally | Zero minutes on billing in Tally |
| Risk of typing errors in every bill | Zero errors — data flows automatically |
| Bills created hours after actual sale | Bills created the moment order is delivered |
| Accountant needed for billing | Accountant freed for real accounting work |
| ₹900+ hours wasted per year | ₹900 hours reclaimed per year |

#### Prerequisites

- Products in DIYA must match Stock Items in Tally (name matching or ID mapping)
- Retailers in DIYA must match Party Ledgers in Tally
- Tally must be open on Ramesh's PC when order is delivered (true during business hours)
- Tally's HTTP server must be enabled (default setting)

---

### Feature 6 — Automatic Payment Entry (DIYA → Tally, Auto Receipt Voucher)

#### What is a Receipt Voucher?

When Ramesh receives payment from a retailer — whether it is cash, UPI, NEFT, or cheque — he must record it in Tally as a **receipt voucher**. This entry:
- Increases Ramesh's bank/cash balance
- Reduces the outstanding amount the retailer owes
- Creates a record for bank reconciliation

#### The Current Pain

Suresh Agencies pays ₹8,500 via UPI. Ramesh confirms the payment in DIYA. Done.

But then Ramesh must open Tally and type:
- Receipt from: Suresh Agencies
- Amount: ₹8,500
- Mode: UPI
- Against invoice: DIYA-0045
- Narration: "Payment received via UPI"
- Save

30-50 payments per day × 2-3 minutes each = **1 to 2.5 hours daily** on payment entries in Tally.

#### The Solution With Tally Sync

When Ramesh confirms a payment on DIYA, DIYA automatically:
1. Prepares a receipt voucher XML
2. Sends it to Tally
3. Tally records the payment against the correct bill
4. Outstanding balance reduces in Tally automatically

The payment mode (UPI/Cash/NEFT) is correctly coded so it goes to the right bank/cash ledger in Tally.

#### Life Before vs After

| Before | After |
|---|---|
| 1-2.5 hours daily on payment entries | Zero minutes |
| Outstanding in Tally always outdated | Outstanding in Tally always current |
| Bank reconciliation is painful | Bank reconciliation is easy |
| Accountant spends days reconciling | Accountant reviews, not reconciles |

#### Prerequisites

- Feature 5 must be complete (sales voucher must exist in Tally to apply payment against)
- Payment modes in DIYA must be mapped to correct bank/cash ledgers in Tally
  - Example: UPI payments → "UPI Account" ledger in Tally
  - Cash payments → "Cash" ledger in Tally

---

### Feature 7 — New Retailer Auto-Created in Tally

#### The Problem

Ramesh approves a new retailer (say, "Lakshmi Stores") on DIYA. Great. But Lakshmi Stores does not exist as a party in Tally yet.

When DIYA tries to send a bill to Tally for Lakshmi Stores, Tally says: "Who is Lakshmi Stores? I don't know them." The bill fails.

Currently, Ramesh's accountant must manually create the party in Tally before the first bill can be generated. This creates a dependency — bills cannot flow to Tally until the accountant creates the party.

#### The Solution With Tally Sync

When Ramesh approves a new retailer connection in DIYA:
1. DIYA automatically creates a party ledger for that retailer in Tally
2. Party is created under "Sundry Debtors" group (the standard for customers)
3. Retailer's name, address, and GSTIN (if available) are populated in Tally
4. Future bills for this retailer flow to Tally automatically from day one

**Zero accountant involvement needed for new customer setup.**

#### Life Before vs After

| Before | After |
|---|---|
| Accountant must manually add each new customer to Tally | Automatic — happens on connection approval |
| Bills cannot go to Tally until accountant creates party | First bill flows to Tally immediately |
| Delay between DIYA and Tally being in sync | Zero delay |

#### Prerequisites

- Feature 5 must be complete (Tally connection established)
- Retailer information (name, address, GSTIN) must be collected in DIYA at registration
- Tally must be open when connection is approved

---

### Feature 8 — Automatic Stock Deduction in Tally

#### What is Stock Deduction?

When Ramesh sells 50 boxes of Surf Excel, he has 50 fewer boxes. In Tally, this stock reduction is recorded automatically when a sales bill is saved — because the bill says "50 boxes of Surf Excel sold."

This seems simple. But there is a catch.

#### The Current Pain

DIYA correctly reduces stock when an order is fulfilled. But Tally's stock is updated only when the accountant types the bill in Tally. If the accountant types bills at the end of the day (or the next day, or at week end), Tally's stock is wrong for that entire period.

This matters because:
- Tally's stock report (used for purchase planning) is inaccurate
- Month-end stock value in balance sheet is wrong
- GST stock reconciliation fails

#### The Solution With Tally Sync

Since Feature 5 (auto sales voucher) already creates the bill in Tally immediately when an order is delivered, Tally's stock is deducted at the exact same moment. No separate action needed.

**This feature is essentially free — it comes automatically with Feature 5.**

When the auto sales voucher is created in Tally:
- Tally reads the items in the voucher
- Tally deducts stock for each item automatically
- Stock in Tally = Stock in DIYA (always in sync)

#### Life Before vs After

| Before | After |
|---|---|
| Tally stock is always outdated | Tally stock is always accurate |
| Purchase planning based on wrong data | Purchase planning based on real data |
| Month-end stock audit is painful | Month-end stock audit is automatic |
| Balance sheet stock value is wrong | Balance sheet stock value is correct |

#### Prerequisites

- Feature 5 must be complete (this comes for free with auto sales voucher)
- Stock items in Tally must match products in DIYA

---

### Feature 9 — GST Return Preparation is Automatic (GSTR-1 Ready)

#### What is GSTR-1?

GSTR-1 is a **monthly report that every GST-registered business must file with the Indian government.** It lists every sale made during the month:
- Buyer's GSTIN
- Invoice number
- Invoice date
- Total taxable value
- CGST charged
- SGST charged
- IGST charged (for sales to other states)

It must be filed online at the GST portal (www.gst.gov.in) by the **11th of the following month.**

#### The Current Pain (Without Tally Sync)

If Tally is not updated with all sales data, the accountant must:
1. Get all sales data from DIYA (30-50 bills per day × 25 working days = 750-1250 bills per month)
2. Cross-check with Tally
3. Find discrepancies (there are always discrepancies when manual entry is involved)
4. Correct errors
5. Generate GSTR-1 report from Tally
6. Upload to GST portal

This process takes **2 to 3 days every month.** It costs money (accountant time), causes stress, and errors in GSTR-1 lead to government notices.

**A wrong GSTR-1 can result in:**
- Financial penalties
- GST notices from the government
- Loss of GST Input Tax Credit for Ramesh's retailers (they lose money because of Ramesh's error)
- In serious cases, suspension of GST registration

#### The Solution With Tally Sync

Since every DIYA sale automatically creates a Tally sales voucher (Feature 5), Tally always has complete, accurate data for all sales.

When month-end comes:
1. Accountant opens Tally
2. Clicks "Generate GSTR-1 Report"
3. Tally automatically compiles all sales with correct HSN codes, GSTIN, amounts, tax breakdowns
4. Report is ready to upload to GST portal
5. **Total time: 15 minutes**

No cross-checking. No discrepancies. No stress. No penalties.

#### Life Before vs After

| Before | After |
|---|---|
| 2-3 days per month on GST filing | 15 minutes per month |
| Constant risk of errors and penalties | Zero risk — data is always correct |
| Retailers may lose Input Tax Credit | Retailers always get correct ITC |
| Accountant is stressed every month | Accountant is relaxed, accurate |
| CA charges ₹2,000-5,000/month | Accountant does it themselves easily |

#### Prerequisites

- Feature 5 and Feature 6 must be complete (all transactions in Tally)
- Retailers' GSTINs must be collected in DIYA (we need to add this field)
- Wholesaler's own GSTIN must be in DIYA settings (we need to add this field)
- Each product's HSN code must be correct in DIYA (comes from Feature 1)

---

### Feature 10 — Real-Time Profit and Loss Always Accurate

#### What is Profit and Loss (P&L)?

The P&L statement answers the simplest business question: **Is Ramesh making money or losing money?**

It shows:
- Total revenue (all sales)
- Total cost of goods sold (what he paid to buy the products)
- Gross profit (revenue minus cost)
- Expenses (rent, salaries, electricity)
- Net profit (what actually goes into Ramesh's pocket)

#### The Current Pain

Currently, Ramesh's P&L in Tally is accurate only up to the last time his accountant updated it. If the accountant updated it 3 days ago, the P&L is 3 days old.

For a business doing ₹5-10 lakh in daily transactions, 3 days of missing data means the P&L is off by ₹15-30 lakh. Ramesh cannot make good business decisions with wrong P&L.

Questions Ramesh wants to answer:
- "Should I give Suresh more credit or is my cash flow already tight?"
- "Is this month better or worse than last month?"
- "Which product is actually giving me good margin?"

He cannot answer these questions confidently because his financial data is always outdated.

#### The Solution With Tally Sync

Since every sale and every payment flows to Tally automatically (Features 5 and 6), Tally's P&L is always current — updated with every single transaction in real time.

Ramesh can open Tally at any moment and see:
- Exactly how much revenue has been generated today
- Exact outstanding dues
- Exact profit margin
- Cash flow position

Additionally, DIYA's analytics dashboard can pull aggregated financial data and display it in an easy-to-understand visual format — something Tally's P&L report cannot do.

#### Life Before vs After

| Before | After |
|---|---|
| P&L is days or weeks old | P&L is accurate to the last hour |
| Business decisions based on old data | Business decisions based on real data |
| Accountant required to tell financials | Ramesh knows his numbers himself |
| Month-end financial review is chaotic | Month-end financial review is smooth |

#### Prerequisites

- Features 5 and 6 must be complete (all transactions flowing to Tally)
- Purchase entries in Tally must also be maintained (this Ramesh's accountant does)

---

### Feature 11 — Purchase Sync (New Stock → DIYA Auto-Updated)

#### What is a Purchase Entry?

When Ramesh buys 500 boxes of Surf Excel from the manufacturer or distributor, he records this in Tally as a **purchase entry** (also called a purchase voucher). This:
- Increases stock quantity in Tally
- Records the cost of purchase
- Creates a payable (he owes the supplier money)

#### The Current Pain

Ramesh buys 500 boxes of Surf Excel. His accountant enters the purchase in Tally. Tally stock goes up. But DIYA still shows the old stock because nobody told DIYA about the new purchase.

Retailers browse DIYA and see: "Surf Excel — Out of Stock." But Ramesh actually has 500 boxes ready to sell. Lost sales opportunity.

#### The Solution With Tally Sync

When a purchase entry is made in Tally:
1. DIYA's daily sync (triggered every morning) reads the latest stock from Tally
2. DIYA automatically updates stock quantities for all products
3. Products that were showing "Out of Stock" become available again
4. Retailers see correct availability

Ramesh never manually updates stock in DIYA. It happens automatically as a result of his normal Tally accounting.

#### Life Before vs After

| Before | After |
|---|---|
| New stock must be manually updated in DIYA | Auto-updated from Tally purchase entries |
| Retailers see wrong "out of stock" messages | Retailers see accurate availability |
| Lost sales due to incorrect stock display | No lost sales |
| Stock in DIYA always lags reality | Stock in DIYA reflects reality within hours |

#### Prerequisites

- Feature 1 must be complete (products must exist in DIYA to update)
- Feature 2 framework must be built (stock sync mechanism)
- Products in DIYA must be mapped to Tally stock items

---

## 7. How Tally Sync Works Technically (Simple Explanation)

### The Language Tally Speaks: XML

Tally communicates using a language called **XML** (eXtensible Markup Language). Think of it as a structured way of writing information, like a very precise letter format.

To ask Tally for all its stock items, we send it a letter like this:

```xml
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Export Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <EXPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Stock Items</REPORTNAME>
      </REQUESTDESC>
    </EXPORTDATA>
  </BODY>
</ENVELOPE>
```

Tally reads this letter and responds with all its stock items in XML format.

To create a sales bill in Tally, we send it a letter like this:

```xml
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE>
          <VOUCHER VCHTYPE="Sales" ACTION="Create">
            <DATE>20261213</DATE>
            <PARTYLEDGERNAME>Suresh Agencies</PARTYLEDGERNAME>
            <ALLINVENTORYENTRIES.LIST>
              <STOCKITEMNAME>Medimix Soap</STOCKITEMNAME>
              <AMOUNT>-100.00</AMOUNT>
              ...
            </ALLINVENTORYENTRIES.LIST>
          </VOUCHER>
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>
```

This XML is sent to `http://localhost:9000` (Tally's address on the local computer) and Tally automatically creates the sales bill.

### The Flow in DIYA's Code

```
1. DIYA Dashboard (browser) calls: tallyService.getStockItems()
2. tallyService sends XML request to http://localhost:9000
3. Tally responds with XML data
4. tallyService parses the XML into JavaScript objects
5. Dashboard sends parsed data to DIYA backend API
6. Backend saves products/stock/etc to DIYA database
```

For the reverse direction (DIYA → Tally):

```
1. Order is marked as delivered in DIYA
2. Backend creates invoice and sends data to dashboard
3. Dashboard calls: tallyService.createSalesVoucher(invoiceData)
4. tallyService formats data as Tally XML
5. tallyService sends XML to http://localhost:9000
6. Tally creates the bill automatically
7. Dashboard reports success back to backend
8. Backend marks order as "synced to Tally"
```

---

## 8. Prerequisites Before Building

### On the DIYA Side — Data We Need to Collect

Before Tally sync can work correctly, DIYA must collect some additional information that it currently does not store.

| Data Point | Where to Collect | Why Needed |
|---|---|---|
| Wholesaler's GSTIN | Settings page | Required on every tax invoice |
| Wholesaler's state | Settings page | To determine CGST+SGST vs IGST |
| Wholesaler's full address | Settings page | Required on tax invoice |
| Retailer's GSTIN | Retailer profile | Required for B2B GST invoices |
| Retailer's state | Retailer registration | To determine intra/inter-state |
| Product's Tally stock item name | Product catalog | For exact matching with Tally |

### On the Tally Side — What the Wholesaler Needs

The wholesaler must have:
1. **Tally ERP 9 or TallyPrime** installed on their Windows computer
2. **Tally data company** set up with:
   - All products as Stock Items
   - All customers as Sundry Debtors under Accounts Receivable
   - GST configuration done (most active Tally users already have this)
3. **Tally must be open** when sync operations happen
4. **Port 9000 must not be blocked** by firewall (it is open by default)

### Technical Prerequisites in DIYA Codebase

1. `TallyGatewayService` already exists in the backend — but it needs to be moved to the frontend (browser-side) for production use
2. A new `TallyService` must be created in the dashboard (TypeScript/JavaScript)
3. New API endpoints on backend to receive synced data from frontend
4. Product-to-TallyStockItem mapping table in database
5. Retailer-to-TallyParty mapping table in database
6. "Tally Sync Status" tracking per order/payment

---

## 9. Implementation Phases

### Phase 0 — Foundation (Before Any Sync Can Work)

**Goal:** Collect the missing data, build the browser-side Tally bridge

**Tasks:**
1. Add GSTIN, state, full address fields to wholesaler settings page and backend
2. Add GSTIN field to retailer profile
3. Create `TallyService.ts` in dashboard — a JavaScript service that can communicate with Tally at localhost:9000
4. Create a "Tally Settings" page in dashboard where wholesaler can:
   - Test Tally connection (ping)
   - See Tally company name (confirms correct company is open)
   - Configure which Tally ledgers to use (Sales ledger, Cash ledger, UPI ledger)
5. Add database tables for product-tally mapping and retailer-tally mapping

**Estimated complexity:** Medium

---

### Phase 1 — The Onboarding Revolution (Features 1, 3, 4)

**Goal:** Wholesaler can onboard completely in under 30 minutes

**Tasks:**
1. Build "Import from Tally" page in dashboard
2. Implement stock items fetch from Tally XML API
3. Build product matching logic (match Tally stock item names to DIYA products)
4. Implement bulk product creation from Tally data
5. Implement Sundry Debtors fetch from Tally
6. Build retailer pre-registration from Tally party data
7. Implement opening balance sync from Tally outstanding report

**This phase alone makes DIYA viable for any business regardless of product count.**

---

### Phase 2 — Zero Double Entry (Features 5, 6, 7, 8)

**Goal:** Every DIYA transaction automatically appears in Tally

**Tasks:**
1. Build auto sales voucher creation on order delivery
2. Build auto receipt voucher creation on payment confirmation
3. Build auto party ledger creation on new retailer approval
4. Verify stock deduction works (comes automatically with sales voucher)
5. Build retry mechanism for failed Tally syncs (Tally might be closed)
6. Build sync status indicator in DIYA dashboard ("Synced to Tally ✓")
7. Build failed sync queue — if Tally is closed, sync when it opens next time

---

### Phase 3 — Stock Intelligence (Features 2, 11)

**Goal:** Stock in DIYA always reflects reality

**Tasks:**
1. Build "Sync Stock Now" button that fetches current quantities from Tally
2. Build scheduled daily sync (runs automatically every morning)
3. Handle products that exist in Tally but not in DIYA (new products added to Tally)
4. Handle products that have been discontinued (zero stock, hidden from catalog)

---

### Phase 4 — GST Excellence (Feature 9)

**Goal:** GSTR-1 is always ready, always correct

**Tasks:**
1. Ensure all vouchers going to Tally include correct HSN codes
2. Add intra-state vs inter-state detection (CGST+SGST vs IGST)
3. Build GSTR-1 preview in DIYA dashboard (before even opening Tally)
4. Add retailer GSTIN to all Tally vouchers
5. Handle B2C (unregistered buyer) vs B2B (registered buyer) correctly in Tally

---

### Phase 5 — Financial Intelligence (Features 10)

**Goal:** Real-time P&L always available

**Tasks:**
1. Pull financial summary data from Tally via XML API
2. Display revenue, cost, profit in DIYA analytics dashboard
3. Per-retailer profitability analysis combining DIYA order data and Tally cost data

---

## 10. The Competitive Advantage

### What Every Other Wholesale App Does

Every other B2B wholesale application in India — no matter how big, no matter how well-funded — treats Tally as a separate system. The wholesaler must manage operations in the app AND accounting in Tally. Double work is accepted as a fact of life.

| Application | Tally Integration |
|---|---|
| Udaan | None |
| Jiomart B2B | None |
| Ninjacart | None |
| Vyapar | Replaces Tally (requires abandoning Tally) |
| Marg ERP | Old, desktop-only, complex |
| **DIYA** | **Full two-way sync — Tally stays, works better** |

### Why DIYA's Approach is Different and Better

The key insight: **we do not ask the wholesaler to give up Tally.**

Giving up Tally is not an option for most wholesalers because:
- Their accountant knows Tally
- Their GST filing is set up in Tally
- 10+ years of business history is in Tally
- Their bank knows Tally reports

DIYA says: **Keep using Tally. We will make it work automatically.**

This is the approach that wins. DIYA becomes the operational layer on top of Tally. Tally becomes the accounting engine beneath DIYA.

### The Pitch in One Conversation

> **Ramesh:** I am already using Tally. If I use DIYA, will I have to maintain both?
> 
> **DIYA:** No. Use DIYA for your operations — orders, deliveries, payments. Tally will update itself automatically. Your accountant can open Tally anytime and find everything already there.
>
> **Ramesh:** So I never have to type bills in Tally again?
>
> **DIYA:** Correct. You approve the order on DIYA. Tally creates the bill. You confirm the payment on DIYA. Tally records the receipt. Stock updates itself. GSTR-1 is always ready.
>
> **Ramesh:** And my accountant can still use Tally normally?
>
> **DIYA:** Exactly. Nothing changes for your accountant. Tally just becomes always up to date, always accurate, with zero effort from you.

This conversation closes every deal with every Tally-using wholesaler in India.

---

## 11. The One-Line Vision

> **DIYA handles the operations. Tally handles the accounting. Neither needs manual intervention. Ramesh runs his business — not his software.**

---

## Appendix A — Glossary

| Term | Simple Meaning |
|---|---|
| **Tally** | The most widely used accounting software in India |
| **Stock Item** | A product in Tally's vocabulary |
| **Party / Ledger** | A customer or supplier in Tally's vocabulary |
| **Sundry Debtors** | Customers who owe you money (retailers, in our case) |
| **Sales Voucher** | A bill for goods sold — the core document of every sale |
| **Receipt Voucher** | Record of a payment received from a customer |
| **Purchase Voucher** | Record of goods purchased from a supplier |
| **HSN Code** | Government code for every product — required on GST invoices |
| **GSTIN** | A business's unique GST registration number |
| **GSTR-1** | Monthly government report of all sales — mandatory for GST-registered businesses |
| **CGST** | Central GST — goes to central government (half of GST for intra-state sales) |
| **SGST** | State GST — goes to state government (other half of GST for intra-state sales) |
| **IGST** | Integrated GST — single GST for inter-state sales |
| **Input Tax Credit (ITC)** | GST that a retailer paid and can claim back — only possible if supplier's invoices are correct |
| **Port 9000** | The address where Tally listens for data exchange requests |
| **XML** | The language used to communicate with Tally |
| **Double Entry** | Doing the same work twice in two different systems — the problem we are eliminating |
| **Intra-state** | Sale within the same state (uses CGST + SGST) |
| **Inter-state** | Sale from one state to another (uses IGST) |

---

*This document is a living document. As implementation progresses, update each feature section with actual API endpoints, field mappings, and XML templates used.*

*Last updated: December 2026 | DIYA Product Team*
