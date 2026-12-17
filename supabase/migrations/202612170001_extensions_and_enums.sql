-- EcoLoop PostgreSQL + PostGIS Extensions & Canonical Enums
-- Migration: 202612170001_extensions_and_enums.sql

-- 1. Required Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS postgis;

-- 2. Canonical Domain Enums
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'account_type') THEN
    CREATE TYPE public.account_type AS ENUM (
      'household',
      'gardener',
      'artisan',
      'ngo_school',
      'recycler'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'waste_category_code') THEN
    CREATE TYPE public.waste_category_code AS ENUM (
      'GREEN',
      'BLUE',
      'RED'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'reuse_potential') THEN
    CREATE TYPE public.reuse_potential AS ENUM (
      'HIGH',
      'MEDIUM',
      'LOW'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'listing_type') THEN
    CREATE TYPE public.listing_type AS ENUM (
      'FREE_GIVEAWAY',
      'LENDING',
      'EXCHANGE'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'listing_status') THEN
    CREATE TYPE public.listing_status AS ENUM (
      'AVAILABLE',
      'CLAIMED',
      'RESERVED',
      'COMPLETED',
      'CANCELLED',
      'EXPIRED'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'pickup_preference') THEN
    CREATE TYPE public.pickup_preference AS ENUM (
      'APARTMENT_GATE',
      'COMMON_AREA',
      'PUBLIC_LANDMARK'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'request_status') THEN
    CREATE TYPE public.request_status AS ENUM (
      'OPEN',
      'MATCHED',
      'FULFILLED',
      'EXPIRED',
      'CANCELLED'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'transaction_status') THEN
    CREATE TYPE public.transaction_status AS ENUM (
      'AVAILABLE',
      'CLAIMED',
      'PICKUP_SCHEDULED',
      'HANDED_OVER',
      'COMPLETED',
      'CANCELLED',
      'DISPUTED'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'eco_tx_type') THEN
    CREATE TYPE public.eco_tx_type AS ENUM (
      'REUSE_HANDOVER',
      'DONATION_FULFILLED',
      'VERIFIED_DIVERSION',
      'REWARD_REDEMPTION',
      'REVERSAL'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'report_status') THEN
    CREATE TYPE public.report_status AS ENUM (
      'OPEN',
      'UNDER_REVIEW',
      'RESOLVED',
      'DISMISSED'
    );
  END IF;
END
$$;
