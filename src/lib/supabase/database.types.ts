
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
            "audit_log": {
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
                    "address": string | null,"created_at": string,"email": string | null,"id": string,"logo_path": string | null,"name": string,"phone": string | null,"professional_id": string | null,"professional_name": string | null,"tax_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"logo_path"?: string | null,"name": string,"phone"?: string | null,"professional_id"?: string | null,"professional_name"?: string | null,"tax_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"logo_path"?: string | null,"name"?: string,"phone"?: string | null,"professional_id"?: string | null,"professional_name"?: string | null,"tax_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"consents": {
                  Row: {
                    "clinic_id": string,"consent_type": string,"granted": boolean,"id": string,"notes": string | null,"patient_id": string,"recorded_at": string,"recorded_by": string | null,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clinic_id": string,"consent_type": string,"granted": boolean,"id"?: string,"notes"?: string | null,"patient_id": string,"recorded_at"?: string,"recorded_by"?: string | null,"version": string
                  }
                  Update: {
                    "clinic_id"?: string,"consent_type"?: string,"granted"?: boolean,"id"?: string,"notes"?: string | null,"patient_id"?: string,"recorded_at"?: string,"recorded_by"?: string | null,"version"?: string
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
                },"measurements": {
                  Row: {
                    "bmi": number | null,"body_fat_pct": number | null,"clinic_id": string,"created_at": string,"created_by": string | null,"height_cm": number | null,"hip_cm": number | null,"id": string,"measured_at": string,"muscle_mass_kg": number | null,"notes": string | null,"other_perimeters": NonNullable<Json>,"patient_id": string,"source": Database["public"]['Enums']["measurement_source"],"waist_cm": number | null,"weight_kg": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bmi"?: never,"body_fat_pct"?: number | null,"clinic_id": string,"created_at"?: string,"created_by"?: string | null,"height_cm"?: number | null,"hip_cm"?: number | null,"id"?: string,"measured_at"?: string,"muscle_mass_kg"?: number | null,"notes"?: string | null,"other_perimeters"?: NonNullable<Json>,"patient_id": string,"source"?: Database["public"]['Enums']["measurement_source"],"waist_cm"?: number | null,"weight_kg"?: number | null
                  }
                  Update: {
                    "bmi"?: never,"body_fat_pct"?: number | null,"clinic_id"?: string,"created_at"?: string,"created_by"?: string | null,"height_cm"?: number | null,"hip_cm"?: number | null,"id"?: string,"measured_at"?: string,"muscle_mass_kg"?: number | null,"notes"?: string | null,"other_perimeters"?: NonNullable<Json>,"patient_id"?: string,"source"?: Database["public"]['Enums']["measurement_source"],"waist_cm"?: number | null,"weight_kg"?: number | null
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
                },"patients": {
                  Row: {
                    "activity_level": Database["public"]['Enums']["activity_level"],"allergies": (string)[],"allergies_other": string | null,"archived_at": string | null,"aversions": (string)[],"aversions_notes": string | null,"birth_date": string,"clinic_id": string,"created_at": string,"created_by": string | null,"diet_type": string,"diet_type_other": string | null,"eating_window_end": string | null,"eating_window_start": string | null,"email": string | null,"family_history": string | null,"fasting_enabled": boolean,"fasting_hours": number | null,"fasting_meals": number | null,"female_health": NonNullable<Json>,"first_name": string,"goals": (string)[],"goals_notes": string | null,"hydration_liters": number | null,"id": string,"intolerances": (string)[],"is_athlete": boolean,"last_name": string,"male_health": NonNullable<Json>,"medical_history": string | null,"medication": string | null,"occupation": string | null,"other_clinical": string | null,"phone": string | null,"sex": Database["public"]['Enums']["biological_sex"],"sleep_quality": number | null,"sport": string | null,"stress_level": number | null,"training_hours_per_week": number | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_level"?: Database["public"]['Enums']["activity_level"],"allergies"?: (string)[],"allergies_other"?: string | null,"archived_at"?: string | null,"aversions"?: (string)[],"aversions_notes"?: string | null,"birth_date": string,"clinic_id": string,"created_at"?: string,"created_by"?: string | null,"diet_type"?: string,"diet_type_other"?: string | null,"eating_window_end"?: string | null,"eating_window_start"?: string | null,"email"?: string | null,"family_history"?: string | null,"fasting_enabled"?: boolean,"fasting_hours"?: number | null,"fasting_meals"?: number | null,"female_health"?: NonNullable<Json>,"first_name": string,"goals"?: (string)[],"goals_notes"?: string | null,"hydration_liters"?: number | null,"id"?: string,"intolerances"?: (string)[],"is_athlete"?: boolean,"last_name": string,"male_health"?: NonNullable<Json>,"medical_history"?: string | null,"medication"?: string | null,"occupation"?: string | null,"other_clinical"?: string | null,"phone"?: string | null,"sex": Database["public"]['Enums']["biological_sex"],"sleep_quality"?: number | null,"sport"?: string | null,"stress_level"?: number | null,"training_hours_per_week"?: number | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "activity_level"?: Database["public"]['Enums']["activity_level"],"allergies"?: (string)[],"allergies_other"?: string | null,"archived_at"?: string | null,"aversions"?: (string)[],"aversions_notes"?: string | null,"birth_date"?: string,"clinic_id"?: string,"created_at"?: string,"created_by"?: string | null,"diet_type"?: string,"diet_type_other"?: string | null,"eating_window_end"?: string | null,"eating_window_start"?: string | null,"email"?: string | null,"family_history"?: string | null,"fasting_enabled"?: boolean,"fasting_hours"?: number | null,"fasting_meals"?: number | null,"female_health"?: NonNullable<Json>,"first_name"?: string,"goals"?: (string)[],"goals_notes"?: string | null,"hydration_liters"?: number | null,"id"?: string,"intolerances"?: (string)[],"is_athlete"?: boolean,"last_name"?: string,"male_health"?: NonNullable<Json>,"medical_history"?: string | null,"medication"?: string | null,"occupation"?: string | null,"other_clinical"?: string | null,"phone"?: string | null,"sex"?: Database["public"]['Enums']["biological_sex"],"sleep_quality"?: number | null,"sport"?: string | null,"stress_level"?: number | null,"training_hours_per_week"?: number | null,"updated_at"?: string,"user_id"?: string | null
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
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "current_clinic_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"current_patient_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"is_nutritionist":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           }
          }
          Enums: {
            "activity_level": "sedentary"|"light"|"moderate"|"active"|"very_active","app_role": "nutritionist"|"patient","biological_sex": "female"|"male","measurement_source": "nutritionist"|"patient"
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
            "activity_level": ["sedentary", "light", "moderate", "active", "very_active"],"app_role": ["nutritionist", "patient"],"biological_sex": ["female", "male"],"measurement_source": ["nutritionist", "patient"]
          }
        }
} as const
