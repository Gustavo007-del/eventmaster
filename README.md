# 🎉 EventMaster - Professional Event Management Platform

A complete, production-ready event management platform built with **Next.js 14**, **PostgreSQL**, and modern web technologies. Features separate pages for each functionality with proper authentication and admin controls.

## 🚀 Features

###  Complete Authentication System
- User registration and login with validation
- JWT-based authentication with secure token management
- Role-based access control (User/Admin)
- Protected routes with middleware
- Password hashing with bcrypt (12 salt rounds)

###  Organized Page Structure
- **Authentication Pages**: Separate login and registration
- **Main Pages**: Services, Equipment, Booking, Gallery, Contact
- **Dashboard Pages**: User dashboard, Admin dashboard, Profile
- **Responsive Layout**: Mobile-first design approach

### 👤 User Features
- **Browse Services**: 6 professional service packages with pricing
- **Equipment Rental**: 8+ equipment items with availability status
- **Event Booking**: Complete booking form with validation
- **Gallery**: Beautiful showcase of past events
- **Profile Management**: Update personal information
- **Dashboard**: Personal booking history and statistics

###  Admin Features
- **Quotation builder**: Itemized quotes with discounts, GST, validity, statuses, and sequential quote numbers
- **Event planning**: Guest seating, checklists, and event timelines per booking
- **Admin Dashboard**: Business analytics and metrics
- **User Management**: View and manage all users
- **Booking Management**: Approve/reject bookings
- **Revenue Tracking**: Financial analytics and growth metrics
- **Content Management**: Update services and equipment

###  Professional Design
- **Modern UI**: Clean, professional interface
- **Component Library**: Reusable UI components
- **Smooth Animations**: Professional transitions and effects
- **Responsive Design**: Works perfectly on all devices
- **Accessibility**: Full keyboard navigation and screen reader support

##  Tech Stack

- **Frontend**: Next.js 14 with App Router & TypeScript
- **Database**: PostgreSQL with connection pooling
- **Authentication**: JWT tokens with bcrypt password hashing
- **Styling**: Tailwind CSS with custom design system
- **UI Components**: Custom component library
- **Icons**: Lucide React
- **Notifications**: React Hot Toast
- **Forms**: React Hook Form with validation
- **State Management**: React Context API

##  Prerequisites

- **Node.js 18+** installed on your system
- **PostgreSQL** installed and running
- **Git** for version control (optional)

## Mobile app

An Expo/React Native client is included in `mobile/`. It supports the same API login for both normal users and admins, user booking creation/history, and admin metrics, booking approvals, and user listing. See `mobile/README.md` for device setup and `EXPO_PUBLIC_API_URL` configuration.

## WhatsApp rental flow

Set `NEXT_PUBLIC_WHATSAPP_NUMBER` to the business number in international format. The rental page creates a free pre-filled `wa.me` message. Admins can paste/forward varied messages to the protected `/api/admin/equipment-rentals/parse` endpoint, or create a pending rental directly through `/api/admin/equipment-rentals/from-message`. Catalog aliases such as `chairs`, `speakers`, `mandapam`, `lights`, `generator`, and `photo booth` are supported. Inventory is deducted when a rental is confirmed and restored if that rental is cancelled. Admins can print/save a rent bill from the rental details screen.

## Implementation plan

See [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) for the ordered feature backlog and completion status. Run `database-setup.sql` again after pulling schema changes. New optional production variables include `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_GRAPH_VERSION`, and `CRON_SECRET`.

