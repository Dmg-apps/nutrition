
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
            "appointments": {
                  Row: {
                    "cancelled_reason": string | null,"clinic_id": string,"created_at": string,"created_by": string | null,"duration_min": number,"ends_at": string,"google_event_id": string | null,"id": string,"kind": Database["public"]['Enums']["appointment_kind"],"location": string | null,"meet_url": string | null,"mode": Database["public"]['Enums']["appointment_mode"],"notes": string | null,"patient_id": string,"patient_message": string | null,"patient_responded_at": string | null,"patient_response": string | null,"reminder_channel": string | null,"reminder_sent_at": string | null,"response_reviewed_at": string | null,"starts_at": string,"status": Database["public"]['Enums']["appointment_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelled_reason"?: string | null,"clinic_id": string,"created_at"?: string,"created_by"?: string | null,"duration_min"?: number,"ends_at": string,"google_event_id"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["appointment_kind"],"location"?: string | null,"meet_url"?: string | null,"mode"?: Database["public"]['Enums']["appointment_mode"],"notes"?: string | null,"patient_id": string,"patient_message"?: string | null,"patient_responded_at"?: string | null,"patient_response"?: string | null,"reminder_channel"?: string | null,"reminder_sent_at"?: string | null,"response_reviewed_at"?: string | null,"starts_at": string,"status"?: Database["public"]['Enums']["appointment_status"],"updated_at"?: string
                  }
                  Update: {
                    "cancelled_reason"?: string | null,"clinic_id"?: string,"created_at"?: string,"created_by"?: string | null,"duration_min"?: number,"ends_at"?: string,"google_event_id"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["appointment_kind"],"location"?: string | null,"meet_url"?: string | null,"mode"?: Database["public"]['Enums']["appointment_mode"],"notes"?: string | null,"patient_id"?: string,"patient_message"?: string | null,"patient_responded_at"?: string | null,"patient_response"?: string | null,"reminder_channel"?: string | null,"reminder_sent_at"?: string | null,"response_reviewed_at"?: string | null,"starts_at"?: string,"status"?: Database["public"]['Enums']["appointment_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "appointments_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"changed_fields": (string)[] | null,"clinic_id": string | null,"created_at": string,"id": number,"record_id": string | null,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"changed_fields"?: (string)[] | null,"clinic_id"?: string | null,"created_at"?: string,"id"?: never,"record_id"?: string | null,"table_name": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"changed_fields"?: (string)[] | null,"clinic_id"?: string | null,"created_at"?: string,"id"?: never,"record_id"?: string | null,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"clinics": {
                  Row: {
                    "address": string | null,"created_at": string,"email": string | null,"id": string,"logo_path": string | null,"name": string,"phone": string | null,"professional_id": string | null,"professional_name": string | null,"tax_id": string | null,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"logo_path"?: string | null,"name": string,"phone"?: string | null,"professional_id"?: string | null,"professional_name"?: string | null,"tax_id"?: string | null,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"logo_path"?: string | null,"name"?: string,"phone"?: string | null,"professional_id"?: string | null,"professional_name"?: string | null,"tax_id"?: string | null,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"consents": {
                  Row: {
                    "acknowledged_at": string | null,"clinic_id": string,"consent_type": string,"granted": boolean,"id": string,"notes": string | null,"patient_id": string,"recorded_at": string,"recorded_by": string | null,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acknowledged_at"?: string | null,"clinic_id": string,"consent_type": string,"granted": boolean,"id"?: string,"notes"?: string | null,"patient_id": string,"recorded_at"?: string,"recorded_by"?: string | null,"version": string
                  }
                  Update: {
                    "acknowledged_at"?: string | null,"clinic_id"?: string,"consent_type"?: string,"granted"?: boolean,"id"?: string,"notes"?: string | null,"patient_id"?: string,"recorded_at"?: string,"recorded_by"?: string | null,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "consents_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "consents_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    }
                  ]
                },"consultation_notes": {
                  Row: {
                    "clinic_id": string,"content": string,"created_at": string,"created_by": string | null,"id": string,"note_date": string,"patient_id": string,"title": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clinic_id": string,"content": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"note_date"?: string,"patient_id": string,"title"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "clinic_id"?: string,"content"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"note_date"?: string,"patient_id"?: string,"title"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "consultation_notes_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "consultation_notes_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    }
                  ]
                },"diet_plan_items": {
                  Row: {
                    "clinic_id": string,"food_id": string,"grams": number,"id": string,"meal_id": string,"note": string | null,"plan_id": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "clinic_id": string,"food_id": string,"grams": number,"id"?: string,"meal_id": string,"note"?: string | null,"plan_id": string,"position"?: number
                  }
                  Update: {
                    "clinic_id"?: string,"food_id"?: string,"grams"?: number,"id"?: string,"meal_id"?: string,"note"?: string | null,"plan_id"?: string,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "diet_plan_items_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diet_plan_items_food_id_fkey"
      columns: ["food_id"]
isOneToOne: false
      referencedRelation: "foods"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diet_plan_items_meal_id_fkey"
      columns: ["meal_id"]
isOneToOne: false
      referencedRelation: "diet_plan_meals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diet_plan_items_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "diet_plans"
      referencedColumns: ["id"]
    }
                  ]
                },"diet_plan_meals": {
                  Row: {
                    "clinic_id": string,"day_index": number,"id": string,"meal_time": string | null,"plan_id": string,"position": number,"recipe_id": string | null,"slot": string,"target_kcal": number | null,"title": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "clinic_id": string,"day_index": number,"id"?: string,"meal_time"?: string | null,"plan_id": string,"position"?: number,"recipe_id"?: string | null,"slot": string,"target_kcal"?: number | null,"title"?: string | null
                  }
                  Update: {
                    "clinic_id"?: string,"day_index"?: number,"id"?: string,"meal_time"?: string | null,"plan_id"?: string,"position"?: number,"recipe_id"?: string | null,"slot"?: string,"target_kcal"?: number | null,"title"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "diet_plan_meals_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diet_plan_meals_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "diet_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diet_plan_meals_recipe_id_fkey"
      columns: ["recipe_id"]
isOneToOne: false
      referencedRelation: "recipes"
      referencedColumns: ["id"]
    }
                  ]
                },"diet_plans": {
                  Row: {
                    "ai_model": string | null,"approved_at": string | null,"approved_by": string | null,"clinic_id": string,"created_at": string,"created_by": string | null,"days": number,"generator": string,"id": string,"meals_per_day": number,"notes": string | null,"params": NonNullable<Json>,"parent_id": string | null,"patient_id": string,"recommendations": NonNullable<Json>,"requirements": NonNullable<Json>,"start_date": string | null,"status": Database["public"]['Enums']["plan_status"],"title": string,"updated_at": string,"version": number,"warnings": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_model"?: string | null,"approved_at"?: string | null,"approved_by"?: string | null,"clinic_id": string,"created_at"?: string,"created_by"?: string | null,"days": number,"generator"?: string,"id"?: string,"meals_per_day": number,"notes"?: string | null,"params"?: NonNullable<Json>,"parent_id"?: string | null,"patient_id": string,"recommendations"?: NonNullable<Json>,"requirements"?: NonNullable<Json>,"start_date"?: string | null,"status"?: Database["public"]['Enums']["plan_status"],"title": string,"updated_at"?: string,"version"?: number,"warnings"?: (string)[]
                  }
                  Update: {
                    "ai_model"?: string | null,"approved_at"?: string | null,"approved_by"?: string | null,"clinic_id"?: string,"created_at"?: string,"created_by"?: string | null,"days"?: number,"generator"?: string,"id"?: string,"meals_per_day"?: number,"notes"?: string | null,"params"?: NonNullable<Json>,"parent_id"?: string | null,"patient_id"?: string,"recommendations"?: NonNullable<Json>,"requirements"?: NonNullable<Json>,"start_date"?: string | null,"status"?: Database["public"]['Enums']["plan_status"],"title"?: string,"updated_at"?: string,"version"?: number,"warnings"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "diet_plans_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diet_plans_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "diet_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diet_plans_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    }
                  ]
                },"foods": {
                  Row: {
                    "allergens": (string)[],"carbs_g": number,"category": string,"clinic_id": string | null,"created_at": string,"created_by": string | null,"density_g_ml": number,"fat_g": number,"fiber_g": number,"id": string,"kcal": number,"micros": NonNullable<Json>,"name": string,"origin": Database["public"]['Enums']["food_origin"],"protein_g": number,"salt_g": number | null,"sat_fat_g": number | null,"source": string,"source_code": string | null,"sugars_g": number | null,"unit": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allergens"?: (string)[],"carbs_g": number,"category": string,"clinic_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"density_g_ml"?: number,"fat_g": number,"fiber_g"?: number,"id"?: string,"kcal": number,"micros"?: NonNullable<Json>,"name": string,"origin"?: Database["public"]['Enums']["food_origin"],"protein_g": number,"salt_g"?: number | null,"sat_fat_g"?: number | null,"source"?: string,"source_code"?: string | null,"sugars_g"?: number | null,"unit"?: string,"updated_at"?: string
                  }
                  Update: {
                    "allergens"?: (string)[],"carbs_g"?: number,"category"?: string,"clinic_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"density_g_ml"?: number,"fat_g"?: number,"fiber_g"?: number,"id"?: string,"kcal"?: number,"micros"?: NonNullable<Json>,"name"?: string,"origin"?: Database["public"]['Enums']["food_origin"],"protein_g"?: number,"salt_g"?: number | null,"sat_fat_g"?: number | null,"source"?: string,"source_code"?: string | null,"sugars_g"?: number | null,"unit"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "foods_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    }
                  ]
                },"google_connections": {
                  Row: {
                    "calendar_id": string,"clinic_id": string,"connected_at": string,"google_email": string | null,"invite_patients": boolean,"refresh_token_enc": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "calendar_id"?: string,"clinic_id": string,"connected_at"?: string,"google_email"?: string | null,"invite_patients"?: boolean,"refresh_token_enc": string,"user_id": string
                  }
                  Update: {
                    "calendar_id"?: string,"clinic_id"?: string,"connected_at"?: string,"google_email"?: string | null,"invite_patients"?: boolean,"refresh_token_enc"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "google_connections_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    }
                  ]
                },"lab_reports": {
                  Row: {
                    "ai_model": string | null,"clinic_id": string,"confirmed_at": string | null,"confirmed_by": string | null,"created_at": string,"created_by": string | null,"doc_type": string,"error_message": string | null,"file_name": string,"file_path": string,"id": string,"interpretation": Json | null,"interpreted_at": string | null,"lab_name": string | null,"mime_type": string,"patient_id": string,"report_date": string | null,"size_bytes": number,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_model"?: string | null,"clinic_id": string,"confirmed_at"?: string | null,"confirmed_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"doc_type"?: string,"error_message"?: string | null,"file_name": string,"file_path": string,"id"?: string,"interpretation"?: Json | null,"interpreted_at"?: string | null,"lab_name"?: string | null,"mime_type": string,"patient_id": string,"report_date"?: string | null,"size_bytes": number,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "ai_model"?: string | null,"clinic_id"?: string,"confirmed_at"?: string | null,"confirmed_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"doc_type"?: string,"error_message"?: string | null,"file_name"?: string,"file_path"?: string,"id"?: string,"interpretation"?: Json | null,"interpreted_at"?: string | null,"lab_name"?: string | null,"mime_type"?: string,"patient_id"?: string,"report_date"?: string | null,"size_bytes"?: number,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lab_reports_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_reports_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    }
                  ]
                },"lab_results": {
                  Row: {
                    "ai_comment": string | null,"biomarker": string,"clinic_id": string,"created_by": string | null,"edited": boolean,"id": string,"patient_id": string,"position": number,"ref_high": number | null,"ref_low": number | null,"ref_text": string | null,"report_id": string,"source_page": number | null,"status": string,"unit": string | null,"value_num": number | null,"value_text": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_comment"?: string | null,"biomarker": string,"clinic_id": string,"created_by"?: string | null,"edited"?: boolean,"id"?: string,"patient_id": string,"position"?: number,"ref_high"?: number | null,"ref_low"?: number | null,"ref_text"?: string | null,"report_id": string,"source_page"?: number | null,"status"?: string,"unit"?: string | null,"value_num"?: number | null,"value_text"?: string | null
                  }
                  Update: {
                    "ai_comment"?: string | null,"biomarker"?: string,"clinic_id"?: string,"created_by"?: string | null,"edited"?: boolean,"id"?: string,"patient_id"?: string,"position"?: number,"ref_high"?: number | null,"ref_low"?: number | null,"ref_text"?: string | null,"report_id"?: string,"source_page"?: number | null,"status"?: string,"unit"?: string | null,"value_num"?: number | null,"value_text"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "lab_results_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_results_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_results_report_id_fkey"
      columns: ["report_id"]
isOneToOne: false
      referencedRelation: "lab_reports"
      referencedColumns: ["id"]
    }
                  ]
                },"measurements": {
                  Row: {
                    "bmi": number | null,"body_fat_pct": number | null,"clinic_id": string,"created_at": string,"created_by": string | null,"height_cm": number | null,"hip_cm": number | null,"id": string,"measured_at": string,"muscle_mass_kg": number | null,"notes": string | null,"other_perimeters": NonNullable<Json>,"patient_id": string,"reviewed_at": string | null,"source": Database["public"]['Enums']["measurement_source"],"waist_cm": number | null,"weight_kg": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bmi"?: never,"body_fat_pct"?: number | null,"clinic_id": string,"created_at"?: string,"created_by"?: string | null,"height_cm"?: number | null,"hip_cm"?: number | null,"id"?: string,"measured_at"?: string,"muscle_mass_kg"?: number | null,"notes"?: string | null,"other_perimeters"?: NonNullable<Json>,"patient_id": string,"reviewed_at"?: string | null,"source"?: Database["public"]['Enums']["measurement_source"],"waist_cm"?: number | null,"weight_kg"?: number | null
                  }
                  Update: {
                    "bmi"?: never,"body_fat_pct"?: number | null,"clinic_id"?: string,"created_at"?: string,"created_by"?: string | null,"height_cm"?: number | null,"hip_cm"?: number | null,"id"?: string,"measured_at"?: string,"muscle_mass_kg"?: number | null,"notes"?: string | null,"other_perimeters"?: NonNullable<Json>,"patient_id"?: string,"reviewed_at"?: string | null,"source"?: Database["public"]['Enums']["measurement_source"],"waist_cm"?: number | null,"weight_kg"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "measurements_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "measurements_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    }
                  ]
                },"patient_preferences": {
                  Row: {
                    "allergies": (string)[],"allergies_other": string | null,"clinic_id": string,"dislikes": (string)[],"fixed_meals": NonNullable<Json>,"intolerances": (string)[],"likes": (string)[],"notes": string | null,"patient_id": string,"reviewed_at": string | null,"reviewed_by": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allergies"?: (string)[],"allergies_other"?: string | null,"clinic_id": string,"dislikes"?: (string)[],"fixed_meals"?: NonNullable<Json>,"intolerances"?: (string)[],"likes"?: (string)[],"notes"?: string | null,"patient_id": string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "allergies"?: (string)[],"allergies_other"?: string | null,"clinic_id"?: string,"dislikes"?: (string)[],"fixed_meals"?: NonNullable<Json>,"intolerances"?: (string)[],"likes"?: (string)[],"notes"?: string | null,"patient_id"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "patient_preferences_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_preferences_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: true
      referencedRelation: "patients"
      referencedColumns: ["id"]
    }
                  ]
                },"patients": {
                  Row: {
                    "activity_level": Database["public"]['Enums']["activity_level"],"allergies": (string)[],"allergies_other": string | null,"archived_at": string | null,"aversions": (string)[],"aversions_notes": string | null,"birth_date": string,"clinic_id": string,"created_at": string,"created_by": string | null,"diet_type": string,"diet_type_other": string | null,"eating_window_end": string | null,"eating_window_start": string | null,"email": string | null,"family_history": string | null,"fasting_enabled": boolean,"fasting_hours": number | null,"fasting_meals": number | null,"fixed_meals": NonNullable<Json>,"female_health": NonNullable<Json>,"first_name": string,"follow_up_frequency": string | null,"goals": (string)[],"goals_notes": string | null,"hydration_liters": number | null,"id": string,"intolerances": (string)[],"is_athlete": boolean,"last_name": string,"male_health": NonNullable<Json>,"medical_history": string | null,"medication": string | null,"occupation": string | null,"other_clinical": string | null,"phone": string | null,"portal_show_progress": boolean,"self_measurement": string,"sex": Database["public"]['Enums']["biological_sex"],"sleep_quality": number | null,"sport": string | null,"stress_level": number | null,"training_hours_per_week": number | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_level"?: Database["public"]['Enums']["activity_level"],"allergies"?: (string)[],"allergies_other"?: string | null,"archived_at"?: string | null,"aversions"?: (string)[],"aversions_notes"?: string | null,"birth_date": string,"clinic_id": string,"created_at"?: string,"created_by"?: string | null,"diet_type"?: string,"diet_type_other"?: string | null,"eating_window_end"?: string | null,"eating_window_start"?: string | null,"email"?: string | null,"family_history"?: string | null,"fasting_enabled"?: boolean,"fasting_hours"?: number | null,"fasting_meals"?: number | null,"fixed_meals"?: NonNullable<Json>,"female_health"?: NonNullable<Json>,"first_name": string,"follow_up_frequency"?: string | null,"goals"?: (string)[],"goals_notes"?: string | null,"hydration_liters"?: number | null,"id"?: string,"intolerances"?: (string)[],"is_athlete"?: boolean,"last_name": string,"male_health"?: NonNullable<Json>,"medical_history"?: string | null,"medication"?: string | null,"occupation"?: string | null,"other_clinical"?: string | null,"phone"?: string | null,"portal_show_progress"?: boolean,"self_measurement"?: string,"sex": Database["public"]['Enums']["biological_sex"],"sleep_quality"?: number | null,"sport"?: string | null,"stress_level"?: number | null,"training_hours_per_week"?: number | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "activity_level"?: Database["public"]['Enums']["activity_level"],"allergies"?: (string)[],"allergies_other"?: string | null,"archived_at"?: string | null,"aversions"?: (string)[],"aversions_notes"?: string | null,"birth_date"?: string,"clinic_id"?: string,"created_at"?: string,"created_by"?: string | null,"diet_type"?: string,"diet_type_other"?: string | null,"eating_window_end"?: string | null,"eating_window_start"?: string | null,"email"?: string | null,"family_history"?: string | null,"fasting_enabled"?: boolean,"fasting_hours"?: number | null,"fasting_meals"?: number | null,"fixed_meals"?: NonNullable<Json>,"female_health"?: NonNullable<Json>,"first_name"?: string,"follow_up_frequency"?: string | null,"goals"?: (string)[],"goals_notes"?: string | null,"hydration_liters"?: number | null,"id"?: string,"intolerances"?: (string)[],"is_athlete"?: boolean,"last_name"?: string,"male_health"?: NonNullable<Json>,"medical_history"?: string | null,"medication"?: string | null,"occupation"?: string | null,"other_clinical"?: string | null,"phone"?: string | null,"portal_show_progress"?: boolean,"self_measurement"?: string,"sex"?: Database["public"]['Enums']["biological_sex"],"sleep_quality"?: number | null,"sport"?: string | null,"stress_level"?: number | null,"training_hours_per_week"?: number | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "patients_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "clinic_id": string,"created_at": string,"full_name": string,"id": string,"role": Database["public"]['Enums']["app_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "clinic_id": string,"created_at"?: string,"full_name": string,"id": string,"role": Database["public"]['Enums']["app_role"]
                  }
                  Update: {
                    "clinic_id"?: string,"created_at"?: string,"full_name"?: string,"id"?: string,"role"?: Database["public"]['Enums']["app_role"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    }
                  ]
                },"recipe_ingredients": {
                  Row: {
                    "clinic_id": string,"food_id": string,"grams": number,"id": string,"note": string | null,"position": number,"recipe_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clinic_id": string,"food_id": string,"grams": number,"id"?: string,"note"?: string | null,"position"?: number,"recipe_id": string
                  }
                  Update: {
                    "clinic_id"?: string,"food_id"?: string,"grams"?: number,"id"?: string,"note"?: string | null,"position"?: number,"recipe_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recipe_ingredients_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recipe_ingredients_food_id_fkey"
      columns: ["food_id"]
isOneToOne: false
      referencedRelation: "foods"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recipe_ingredients_recipe_id_fkey"
      columns: ["recipe_id"]
isOneToOne: false
      referencedRelation: "recipes"
      referencedColumns: ["id"]
    }
                  ]
                },"recipes": {
                  Row: {
                    "clinic_id": string,"created_at": string,"created_by": string | null,"id": string,"instructions": string | null,"meal_types": (string)[],"name": string,"notes": string | null,"photo_path": string | null,"prep_minutes": number | null,"servings": number,"tags": (string)[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clinic_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"instructions"?: string | null,"meal_types"?: (string)[],"name": string,"notes"?: string | null,"photo_path"?: string | null,"prep_minutes"?: number | null,"servings"?: number,"tags"?: (string)[],"updated_at"?: string
                  }
                  Update: {
                    "clinic_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"instructions"?: string | null,"meal_types"?: (string)[],"name"?: string,"notes"?: string | null,"photo_path"?: string | null,"prep_minutes"?: number | null,"servings"?: number,"tags"?: (string)[],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recipes_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "my_google_connection":
{ Args: Record<PropertyKey, never>; Returns: {
              "calendar_id": string,"connected_at": string,"google_email": string,"invite_patients": boolean
            }[]
                           },
"portal_appointments":
{ Args: Record<PropertyKey, never>; Returns: {
              "duration_min": number,"id": string,"kind": Database["public"]['Enums']["appointment_kind"],"location": string,"meet_url": string,"mode": Database["public"]['Enums']["appointment_mode"],"starts_at": string,"status": Database["public"]['Enums']["appointment_status"],"patient_response": string | null
            }[]
                           },
"portal_respond_appointment":
{ Args: { p_appointment: string; p_response: string; p_message?: string }; Returns: undefined
                           },
"portal_measurement_status":
{ Args: Record<PropertyKey, never>; Returns: {
              "mode": string,"next_date": string,"show_progress": boolean
            }[]
                           },
"portal_set_consent":
{ Args: { "p_granted": boolean,"p_type": string }; Returns: undefined
                           },
"portal_update_contact":
{ Args: { "p_phone": string }; Returns: undefined
                           },
"save_diet_plan_content":
{ Args: { "p_meals": Json,"p_plan": string,"p_recommendations"?: Json }; Returns: undefined
                           },
"save_lab_results":
{ Args: { "p_confirm": boolean,"p_report": string,"p_results": Json }; Returns: undefined
                           },
"save_recipe":
{ Args: { "p_id"?: string,"p_ingredients": Json,"p_recipe": Json }; Returns: string
                           }
          }
          Enums: {
            "activity_level": "sedentary"|"light"|"moderate"|"active"|"very_active","app_role": "nutritionist"|"patient","appointment_kind": "primera"|"seguimiento"|"revision"|"otra","appointment_mode": "presencial"|"online"|"telefono","appointment_status": "pendiente"|"confirmada"|"cancelada"|"completada","biological_sex": "female"|"male","food_origin": "vegetal"|"lacteo"|"huevo"|"pescado"|"marisco"|"carne"|"miel","measurement_source": "nutritionist"|"patient","plan_status": "borrador"|"aprobado"|"archivado"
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
            "activity_level": ["sedentary", "light", "moderate", "active", "very_active"],"app_role": ["nutritionist", "patient"],"appointment_kind": ["primera", "seguimiento", "revision", "otra"],"appointment_mode": ["presencial", "online", "telefono"],"appointment_status": ["pendiente", "confirmada", "cancelada", "completada"],"biological_sex": ["female", "male"],"food_origin": ["vegetal", "lacteo", "huevo", "pescado", "marisco", "carne", "miel"],"measurement_source": ["nutritionist", "patient"],"plan_status": ["borrador", "aprobado", "archivado"]
          }
        }
} as const
