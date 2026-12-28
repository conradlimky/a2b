
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activity_log": {
                  Row: {
                    "actor_id": string | null,"created_at": string,"detail": NonNullable<Json>,"entity": string,"entity_id": string | null,"id": number,"label": string,"trip_id": string,"verb": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"created_at"?: string,"detail"?: NonNullable<Json>,"entity": string,"entity_id"?: string | null,"id"?: never,"label"?: string,"trip_id": string,"verb": string
                  }
                  Update: {
                    "actor_id"?: string | null,"created_at"?: string,"detail"?: NonNullable<Json>,"entity"?: string,"entity_id"?: string | null,"id"?: never,"label"?: string,"trip_id"?: string,"verb"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_log_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_log_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"attachments": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"item_id": string | null,"mime": string,"name": string,"path": string,"reservation_id": string | null,"size": number,"trip_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"item_id"?: string | null,"mime": string,"name": string,"path": string,"reservation_id"?: string | null,"size": number,"trip_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"item_id"?: string | null,"mime"?: string,"name"?: string,"path"?: string,"reservation_id"?: string | null,"size"?: number,"trip_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attachments_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachments_reservation_id_fkey"
      columns: ["reservation_id"]
isOneToOne: false
      referencedRelation: "reservations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachments_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachments_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"checklist_items": {
                  Row: {
                    "amount": number | null,"assignee_id": string | null,"checklist_id": string,"created_at": string,"currency": string | null,"done": boolean,"id": string,"link": Json | null,"qty": number,"shop": string | null,"slot": string | null,"sort_key": string,"text": string,"trip_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number | null,"assignee_id"?: string | null,"checklist_id": string,"created_at"?: string,"currency"?: string | null,"done"?: boolean,"id"?: string,"link"?: Json | null,"qty"?: number,"shop"?: string | null,"slot"?: string | null,"sort_key": string,"text"?: string,"trip_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "amount"?: number | null,"assignee_id"?: string | null,"checklist_id"?: string,"created_at"?: string,"currency"?: string | null,"done"?: boolean,"id"?: string,"link"?: Json | null,"qty"?: number,"shop"?: string | null,"slot"?: string | null,"sort_key"?: string,"text"?: string,"trip_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "checklist_items_assignee_id_fkey"
      columns: ["assignee_id"]
isOneToOne: false
      referencedRelation: "trip_members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checklist_items_checklist_id_fkey"
      columns: ["checklist_id"]
isOneToOne: false
      referencedRelation: "checklists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checklist_items_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checklist_items_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"checklists": {
                  Row: {
                    "created_at": string,"day_id": string | null,"id": string,"kind": Database["public"]['Enums']["checklist_kind"],"slot_names": NonNullable<Json>,"sort_key": string,"title": string,"trip_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"day_id"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["checklist_kind"],"slot_names"?: NonNullable<Json>,"sort_key": string,"title"?: string,"trip_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"day_id"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["checklist_kind"],"slot_names"?: NonNullable<Json>,"sort_key"?: string,"title"?: string,"trip_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "checklists_day_id_fkey"
      columns: ["day_id"]
isOneToOne: false
      referencedRelation: "days"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checklists_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checklists_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"comments": {
                  Row: {
                    "author_id": string,"body": string,"created_at": string,"day_id": string | null,"id": string,"item_id": string | null,"mentions": (string)[],"trip_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string,"body": string,"created_at"?: string,"day_id"?: string | null,"id"?: string,"item_id"?: string | null,"mentions"?: (string)[],"trip_id": string
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"created_at"?: string,"day_id"?: string | null,"id"?: string,"item_id"?: string | null,"mentions"?: (string)[],"trip_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comments_day_id_fkey"
      columns: ["day_id"]
isOneToOne: false
      referencedRelation: "days"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"day_plans": {
                  Row: {
                    "created_at": string,"day_id": string,"hidden_on_map": boolean,"id": string,"is_primary": boolean,"label": string,"sort_key": string,"title": string,"trip_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"day_id": string,"hidden_on_map"?: boolean,"id"?: string,"is_primary"?: boolean,"label": string,"sort_key": string,"title"?: string,"trip_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"day_id"?: string,"hidden_on_map"?: boolean,"id"?: string,"is_primary"?: boolean,"label"?: string,"sort_key"?: string,"title"?: string,"trip_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "day_plans_day_id_fkey"
      columns: ["day_id"]
isOneToOne: false
      referencedRelation: "days"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "day_plans_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "day_plans_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"days": {
                  Row: {
                    "collapsed": boolean,"colour": string | null,"created_at": string,"date": string | null,"day_index": number,"hidden_on_map": boolean,"id": string,"sort_key": string,"timezone": string | null,"title": string,"trip_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "collapsed"?: boolean,"colour"?: string | null,"created_at"?: string,"date"?: string | null,"day_index": number,"hidden_on_map"?: boolean,"id"?: string,"sort_key": string,"timezone"?: string | null,"title"?: string,"trip_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "collapsed"?: boolean,"colour"?: string | null,"created_at"?: string,"date"?: string | null,"day_index"?: number,"hidden_on_map"?: boolean,"id"?: string,"sort_key"?: string,"timezone"?: string | null,"title"?: string,"trip_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "days_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "days_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"expense_shares": {
                  Row: {
                    "expense_id": string,"member_id": string,"trip_id": string,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "expense_id": string,"member_id": string,"trip_id": string,"value": number
                  }
                  Update: {
                    "expense_id"?: string,"member_id"?: string,"trip_id"?: string,"value"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "expense_shares_expense_id_fkey"
      columns: ["expense_id"]
isOneToOne: false
      referencedRelation: "expenses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expense_shares_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "trip_members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expense_shares_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expense_shares_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "amount": number,"category": Database["public"]['Enums']["expense_category"],"created_at": string,"currency": string,"date": string,"description": string,"fx_rate": number,"id": string,"item_id": string | null,"paid_by": string,"reservation_id": string | null,"split_type": Database["public"]['Enums']["split_type"],"trip_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"category"?: Database["public"]['Enums']["expense_category"],"created_at"?: string,"currency": string,"date": string,"description"?: string,"fx_rate"?: number,"id"?: string,"item_id"?: string | null,"paid_by": string,"reservation_id"?: string | null,"split_type"?: Database["public"]['Enums']["split_type"],"trip_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "amount"?: number,"category"?: Database["public"]['Enums']["expense_category"],"created_at"?: string,"currency"?: string,"date"?: string,"description"?: string,"fx_rate"?: number,"id"?: string,"item_id"?: string | null,"paid_by"?: string,"reservation_id"?: string | null,"split_type"?: Database["public"]['Enums']["split_type"],"trip_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_paid_by_fkey"
      columns: ["paid_by"]
isOneToOne: false
      referencedRelation: "trip_members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_reservation_id_fkey"
      columns: ["reservation_id"]
isOneToOne: false
      referencedRelation: "reservations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"guides": {
                  Row: {
                    "author_id": string,"author_name": string,"city_pack": string | null,"content": NonNullable<Json>,"day_count": number,"destination_label": string,"id": string,"published_at": string,"slug": string,"stop_count": number,"summary": string,"title": string,"trip_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"author_name"?: string,"city_pack"?: string | null,"content": NonNullable<Json>,"day_count"?: number,"destination_label"?: string,"id"?: string,"published_at"?: string,"slug": string,"stop_count"?: number,"summary"?: string,"title": string,"trip_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string,"author_name"?: string,"city_pack"?: string | null,"content"?: NonNullable<Json>,"day_count"?: number,"destination_label"?: string,"id"?: string,"published_at"?: string,"slug"?: string,"stop_count"?: number,"summary"?: string,"title"?: string,"trip_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "guides_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: true
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "guides_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: true
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"inbound_addresses": {
                  Row: {
                    "created_at": string,"token": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"token"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"token"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"inbound_emails": {
                  Row: {
                    "from_address": string,"id": string,"parse_status": string,"parsed": NonNullable<Json>,"raw_text": string,"received_at": string,"subject": string,"trip_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "from_address"?: string,"id"?: string,"parse_status"?: string,"parsed"?: NonNullable<Json>,"raw_text"?: string,"received_at"?: string,"subject"?: string,"trip_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "from_address"?: string,"id"?: string,"parse_status"?: string,"parsed"?: NonNullable<Json>,"raw_text"?: string,"received_at"?: string,"subject"?: string,"trip_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inbound_emails_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inbound_emails_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"items": {
                  Row: {
                    "address": string,"approx": boolean,"booking_status": Database["public"]['Enums']["booking_status"],"closed_weekdays": (number)[],"cost": number | null,"cost_currency": string | null,"created_at": string,"day_plan_id": string,"duration_minutes": number | null,"id": string,"kind": Database["public"]['Enums']["item_kind"],"lat": number | null,"lng": number | null,"locked": boolean,"name": string,"notes": string,"notes_ydoc": string | null,"opening_hours_text": string,"place_id": string | null,"place_ref": string | null,"reservation_id": string | null,"reservation_role": string | null,"sort_key": string,"start_time": string | null,"travel_mode_to_next": Database["public"]['Enums']["travel_mode"],"trip_id": string,"type": Database["public"]['Enums']["item_type"],"updated_at": string,"updated_by": string | null,"urls": (string)[],"visited": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string,"approx"?: boolean,"booking_status"?: Database["public"]['Enums']["booking_status"],"closed_weekdays"?: (number)[],"cost"?: number | null,"cost_currency"?: string | null,"created_at"?: string,"day_plan_id": string,"duration_minutes"?: number | null,"id"?: string,"kind"?: Database["public"]['Enums']["item_kind"],"lat"?: number | null,"lng"?: number | null,"locked"?: boolean,"name"?: string,"notes"?: string,"notes_ydoc"?: string | null,"opening_hours_text"?: string,"place_id"?: string | null,"place_ref"?: string | null,"reservation_id"?: string | null,"reservation_role"?: string | null,"sort_key": string,"start_time"?: string | null,"travel_mode_to_next"?: Database["public"]['Enums']["travel_mode"],"trip_id": string,"type"?: Database["public"]['Enums']["item_type"],"updated_at"?: string,"updated_by"?: string | null,"urls"?: (string)[],"visited"?: boolean
                  }
                  Update: {
                    "address"?: string,"approx"?: boolean,"booking_status"?: Database["public"]['Enums']["booking_status"],"closed_weekdays"?: (number)[],"cost"?: number | null,"cost_currency"?: string | null,"created_at"?: string,"day_plan_id"?: string,"duration_minutes"?: number | null,"id"?: string,"kind"?: Database["public"]['Enums']["item_kind"],"lat"?: number | null,"lng"?: number | null,"locked"?: boolean,"name"?: string,"notes"?: string,"notes_ydoc"?: string | null,"opening_hours_text"?: string,"place_id"?: string | null,"place_ref"?: string | null,"reservation_id"?: string | null,"reservation_role"?: string | null,"sort_key"?: string,"start_time"?: string | null,"travel_mode_to_next"?: Database["public"]['Enums']["travel_mode"],"trip_id"?: string,"type"?: Database["public"]['Enums']["item_type"],"updated_at"?: string,"updated_by"?: string | null,"urls"?: (string)[],"visited"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "items_day_plan_id_fkey"
      columns: ["day_plan_id"]
isOneToOne: false
      referencedRelation: "day_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "items_place_id_fkey"
      columns: ["place_id"]
isOneToOne: false
      referencedRelation: "places"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "items_reservation_id_fkey"
      columns: ["reservation_id"]
isOneToOne: false
      referencedRelation: "reservations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "items_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "items_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"journal_entries": {
                  Row: {
                    "body": string,"day_id": string,"id": string,"trip_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"day_id": string,"id"?: string,"trip_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "body"?: string,"day_id"?: string,"id"?: string,"trip_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "journal_entries_day_id_fkey"
      columns: ["day_id"]
isOneToOne: true
      referencedRelation: "days"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "journal_entries_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "journal_entries_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"journal_links": {
                  Row: {
                    "token": string,"trip_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "token": string,"trip_id": string
                  }
                  Update: {
                    "token"?: string,"trip_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "journal_links_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: true
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "journal_links_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: true
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"journal_photos": {
                  Row: {
                    "caption": string,"created_at": string,"created_by": string | null,"day_id": string,"height": number,"id": string,"item_id": string | null,"storage_path": string,"trip_id": string,"width": number
                  }
                  ComputedFields: never
                  Insert: {
                    "caption"?: string,"created_at"?: string,"created_by"?: string | null,"day_id": string,"height": number,"id"?: string,"item_id"?: string | null,"storage_path": string,"trip_id": string,"width": number
                  }
                  Update: {
                    "caption"?: string,"created_at"?: string,"created_by"?: string | null,"day_id"?: string,"height"?: number,"id"?: string,"item_id"?: string | null,"storage_path"?: string,"trip_id"?: string,"width"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "journal_photos_day_id_fkey"
      columns: ["day_id"]
isOneToOne: false
      referencedRelation: "days"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "journal_photos_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "journal_photos_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "journal_photos_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "created_at": string,"dedupe_key": string | null,"emailed_at": string | null,"id": string,"kind": string,"payload": NonNullable<Json>,"pushed_at": string | null,"read_at": string | null,"trip_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"dedupe_key"?: string | null,"emailed_at"?: string | null,"id"?: string,"kind": string,"payload"?: NonNullable<Json>,"pushed_at"?: string | null,"read_at"?: string | null,"trip_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"dedupe_key"?: string | null,"emailed_at"?: string | null,"id"?: string,"kind"?: string,"payload"?: NonNullable<Json>,"pushed_at"?: string | null,"read_at"?: string | null,"trip_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"places": {
                  Row: {
                    "address": string,"created_at": string,"fetched_at": string,"id": string,"lat": number,"lng": number,"maps_url": string | null,"name": string,"name_local": string | null,"opening_hours": Json | null,"phone": string | null,"photo_refs": NonNullable<Json>,"price_level": number | null,"provider": string,"provider_place_id": string,"rating": number | null,"rating_count": number | null,"stale_after": string,"types": (string)[],"updated_at": string,"updated_by": string | null,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string,"created_at"?: string,"fetched_at"?: string,"id"?: string,"lat": number,"lng": number,"maps_url"?: string | null,"name": string,"name_local"?: string | null,"opening_hours"?: Json | null,"phone"?: string | null,"photo_refs"?: NonNullable<Json>,"price_level"?: number | null,"provider": string,"provider_place_id": string,"rating"?: number | null,"rating_count"?: number | null,"stale_after"?: string,"types"?: (string)[],"updated_at"?: string,"updated_by"?: string | null,"website"?: string | null
                  }
                  Update: {
                    "address"?: string,"created_at"?: string,"fetched_at"?: string,"id"?: string,"lat"?: number,"lng"?: number,"maps_url"?: string | null,"name"?: string,"name_local"?: string | null,"opening_hours"?: Json | null,"phone"?: string | null,"photo_refs"?: NonNullable<Json>,"price_level"?: number | null,"provider"?: string,"provider_place_id"?: string,"rating"?: number | null,"rating_count"?: number | null,"stale_after"?: string,"types"?: (string)[],"updated_at"?: string,"updated_by"?: string | null,"website"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"created_at": string,"date_format": string,"default_travel_mode": Database["public"]['Enums']["travel_mode"],"home_currency": string,"id": string,"name": string,"notification_prefs": NonNullable<Json>,"settings": NonNullable<Json>,"theme": string,"time_format": string,"units": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"created_at"?: string,"date_format"?: string,"default_travel_mode"?: Database["public"]['Enums']["travel_mode"],"home_currency"?: string,"id": string,"name"?: string,"notification_prefs"?: NonNullable<Json>,"settings"?: NonNullable<Json>,"theme"?: string,"time_format"?: string,"units"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "avatar_path"?: string | null,"created_at"?: string,"date_format"?: string,"default_travel_mode"?: Database["public"]['Enums']["travel_mode"],"home_currency"?: string,"id"?: string,"name"?: string,"notification_prefs"?: NonNullable<Json>,"settings"?: NonNullable<Json>,"theme"?: string,"time_format"?: string,"units"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"id": string,"p256dh": string,"user_agent": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"id"?: string,"p256dh": string,"user_agent"?: string | null,"user_id": string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"p256dh"?: string,"user_agent"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rate_limits": {
                  Row: {
                    "bucket": string,"tokens": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket": string,"tokens": number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "bucket"?: string,"tokens"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reservations": {
                  Row: {
                    "confirmation_no": string,"cost": number | null,"created_at": string,"currency": string | null,"details": NonNullable<Json>,"end_at": string | null,"end_tz": string | null,"flight_no": string | null,"id": string,"lat": number | null,"lng": number | null,"notes": string,"provider_name": string,"source_email_id": string | null,"start_at": string | null,"start_tz": string | null,"status": Database["public"]['Enums']["reservation_status"],"title": string,"trip_id": string,"type": Database["public"]['Enums']["reservation_type"],"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmation_no"?: string,"cost"?: number | null,"created_at"?: string,"currency"?: string | null,"details"?: NonNullable<Json>,"end_at"?: string | null,"end_tz"?: string | null,"flight_no"?: string | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"notes"?: string,"provider_name"?: string,"source_email_id"?: string | null,"start_at"?: string | null,"start_tz"?: string | null,"status"?: Database["public"]['Enums']["reservation_status"],"title"?: string,"trip_id": string,"type": Database["public"]['Enums']["reservation_type"],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "confirmation_no"?: string,"cost"?: number | null,"created_at"?: string,"currency"?: string | null,"details"?: NonNullable<Json>,"end_at"?: string | null,"end_tz"?: string | null,"flight_no"?: string | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"notes"?: string,"provider_name"?: string,"source_email_id"?: string | null,"start_at"?: string | null,"start_tz"?: string | null,"status"?: Database["public"]['Enums']["reservation_status"],"title"?: string,"trip_id"?: string,"type"?: Database["public"]['Enums']["reservation_type"],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reservations_source_email_id_fkey"
      columns: ["source_email_id"]
isOneToOne: false
      referencedRelation: "inbound_emails"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reservations_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reservations_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"settlements": {
                  Row: {
                    "amount": number,"created_at": string,"currency": string,"from_member": string,"id": string,"settled_at": string,"to_member": string,"trip_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"currency": string,"from_member": string,"id"?: string,"settled_at"?: string,"to_member": string,"trip_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"currency"?: string,"from_member"?: string,"id"?: string,"settled_at"?: string,"to_member"?: string,"trip_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "settlements_from_member_fkey"
      columns: ["from_member"]
isOneToOne: false
      referencedRelation: "trip_members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "settlements_to_member_fkey"
      columns: ["to_member"]
isOneToOne: false
      referencedRelation: "trip_members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "settlements_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "settlements_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"trip_members": {
                  Row: {
                    "created_at": string,"display_name": string,"id": string,"invite_email": string | null,"invite_token": string | null,"role": Database["public"]['Enums']["member_role"],"status": Database["public"]['Enums']["member_status"],"trip_id": string,"updated_at": string,"updated_by": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"invite_email"?: string | null,"invite_token"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"status"?: Database["public"]['Enums']["member_status"],"trip_id": string,"updated_at"?: string,"updated_by"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"invite_email"?: string | null,"invite_token"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"status"?: Database["public"]['Enums']["member_status"],"trip_id"?: string,"updated_at"?: string,"updated_by"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "trip_members_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_summaries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trip_members_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id"]
    }
                  ]
                },"trips": {
                  Row: {
                    "budget_amount": number | null,"center_lat": number | null,"center_lng": number | null,"city_pack": string | null,"cover_path": string | null,"created_at": string,"currency": string,"description": string,"destination_label": string,"end_date": string | null,"home_currency": string | null,"home_rate": number | null,"home_rate_date": string | null,"id": string,"num_days": number,"owner_id": string,"share_token": string | null,"start_date": string | null,"timezone": string,"title": string,"updated_at": string,"updated_by": string | null,"visibility": Database["public"]['Enums']["trip_visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "budget_amount"?: number | null,"center_lat"?: number | null,"center_lng"?: number | null,"city_pack"?: string | null,"cover_path"?: string | null,"created_at"?: string,"currency"?: string,"description"?: string,"destination_label"?: string,"end_date"?: string | null,"home_currency"?: string | null,"home_rate"?: number | null,"home_rate_date"?: string | null,"id"?: string,"num_days"?: number,"owner_id": string,"share_token"?: string | null,"start_date"?: string | null,"timezone"?: string,"title": string,"updated_at"?: string,"updated_by"?: string | null,"visibility"?: Database["public"]['Enums']["trip_visibility"]
                  }
                  Update: {
                    "budget_amount"?: number | null,"center_lat"?: number | null,"center_lng"?: number | null,"city_pack"?: string | null,"cover_path"?: string | null,"created_at"?: string,"currency"?: string,"description"?: string,"destination_label"?: string,"end_date"?: string | null,"home_currency"?: string | null,"home_rate"?: number | null,"home_rate_date"?: string | null,"id"?: string,"num_days"?: number,"owner_id"?: string,"share_token"?: string | null,"start_date"?: string | null,"timezone"?: string,"title"?: string,"updated_at"?: string,"updated_by"?: string | null,"visibility"?: Database["public"]['Enums']["trip_visibility"]
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "trip_summaries": {
                  Row: {
                    "destination_label": string,"end_date": string | null,"id": string,"member_count": number | null,"my_role": Database["public"]['Enums']["member_role"] | null,"num_days": number,"start_date": string | null,"stop_count": number | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                           "destination_label"?: string | null,"end_date"?: string | null,"id"?: string | null,"member_count"?: never,"my_role"?: never,"num_days"?: number | null,"start_date"?: string | null,"stop_count"?: never,"title"?: string | null,"updated_at"?: string | null
                         }
                        Update: {
                           "destination_label"?: string | null,"end_date"?: string | null,"id"?: string | null,"member_count"?: never,"my_role"?: never,"num_days"?: number | null,"start_date"?: string | null,"stop_count"?: never,"title"?: string | null,"updated_at"?: string | null
                         }
                        Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "accept_invite":
{ Args: { "p_token": string }; Returns: string
                           },
"apply_trip_changes":
{ Args: { "p": Json }; Returns: undefined
                           },
"create_trip":
{ Args: { "p": Json }; Returns: string
                           },
"get_shared_trip":
{ Args: { "p_token": string }; Returns: Json
                           },
"guide_content":
{ Args: { "p_trip": string }; Returns: Json
                           },
"invite_preview":
{ Args: { "p_token": string }; Returns: Json
                           },
"is_member":
{ Args: { "min_role"?: Database["public"]['Enums']["member_role"],"p_trip": string }; Returns: boolean
                           },
"journal_day_ok":
{ Args: { "p_day": string,"p_item"?: string,"p_trip": string }; Returns: boolean
                           },
"leave_trip":
{ Args: { "p_trip": string }; Returns: undefined
                           },
"move_items":
{ Args: { "p": Json,"p_trip": string }; Returns: undefined
                           },
"my_due_notifications":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"my_inbound_token":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"notif_default":
{ Args: { "p_channel": string,"p_kind": string }; Returns: boolean
                           },
"notif_wants":
{ Args: { "p_channel": string,"p_kind": string,"p_user": string }; Returns: boolean
                           },
"notify":
{ Args: { "p_key"?: string,"p_kind": string,"p_payload": Json,"p_trip": string,"p_user": string }; Returns: undefined
                           },
"notify_trips_starting":
{ Args: { "p_now"?: string,"p_user"?: string }; Returns: number
                           },
"promote_plan":
{ Args: { "p_plan": string }; Returns: undefined
                           },
"public_journal":
{ Args: { "p_token": string }; Returns: Json
                           },
"publish_guide":
{ Args: { "p_summary"?: string,"p_trip": string }; Returns: string
                           },
"role_rank":
{ Args: { "r": Database["public"]['Enums']["member_role"] }; Returns: number
                           },
"save_expense":
{ Args: { "p": Json }; Returns: undefined
                           },
"save_push_subscription":
{ Args: { "p_auth": string,"p_endpoint": string,"p_p256dh": string,"p_user_agent"?: string }; Returns: undefined
                           },
"set_journal_sharing":
{ Args: { "p_on": boolean,"p_trip": string }; Returns: string
                           },
"set_trip_sharing":
{ Args: { "p_on": boolean,"p_trip": string }; Returns: string
                           },
"storage_trip":
{ Args: { "p_name": string }; Returns: string
                           },
"take_token":
{ Args: { "p_bucket": string }; Returns: Json
                           },
"transfer_ownership":
{ Args: { "p_member": string,"p_trip": string }; Returns: undefined
                           },
"trip_soon_payload":
{ Args: { "p_trip": string }; Returns: Json
                           },
"unpublish_guide":
{ Args: { "p_trip": string }; Returns: undefined
                           }
          }
          Enums: {
            "booking_status": "none"|"todo"|"booked","checklist_kind": "packing"|"todo"|"shopping","expense_category": "lodging"|"food"|"transport"|"activities"|"shopping"|"other","item_kind": "food"|"cafe"|"sight"|"outdoor"|"activity"|"event"|"shop"|"night"|"lodging"|"transit"|"other","item_type": "place"|"note"|"checklist"|"reservation_ref","member_role": "owner"|"editor"|"viewer","member_status": "pending"|"active","reservation_status": "confirmed"|"needs_review","reservation_type": "flight"|"lodging"|"car_rental"|"restaurant"|"train"|"bus"|"ferry"|"activity"|"other","split_type": "equal"|"exact"|"percent"|"shares","travel_mode": "walk"|"drive"|"transit"|"cycle"|"flight"|"none","trip_visibility": "private"|"link"|"public_guide"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "booking_status": ["none", "todo", "booked"],"checklist_kind": ["packing", "todo", "shopping"],"expense_category": ["lodging", "food", "transport", "activities", "shopping", "other"],"item_kind": ["food", "cafe", "sight", "outdoor", "activity", "event", "shop", "night", "lodging", "transit", "other"],"item_type": ["place", "note", "checklist", "reservation_ref"],"member_role": ["owner", "editor", "viewer"],"member_status": ["pending", "active"],"reservation_status": ["confirmed", "needs_review"],"reservation_type": ["flight", "lodging", "car_rental", "restaurant", "train", "bus", "ferry", "activity", "other"],"split_type": ["equal", "exact", "percent", "shares"],"travel_mode": ["walk", "drive", "transit", "cycle", "flight", "none"],"trip_visibility": ["private", "link", "public_guide"]
          }
        }
} as const
