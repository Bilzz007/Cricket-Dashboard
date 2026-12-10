-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create enum for status
CREATE TYPE individual_status AS ENUM ('living', 'deceased', 'unknown');

-- Create enum for gender
CREATE TYPE gender_type AS ENUM ('male', 'female', 'other', 'unknown');

-- Create enum for relationship types
CREATE TYPE relationship_type AS ENUM ('marriage', 'parent-child', 'sibling');

-- Create enum for user roles
CREATE TYPE user_role AS ENUM ('admin', 'editor', 'viewer');

-- Users table with roles
CREATE TABLE IF NOT EXISTS public.user_profiles (
    id UUID REFERENCES auth.users(id) PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT,
    role user_role DEFAULT 'viewer',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Individuals table
CREATE TABLE IF NOT EXISTS public.individuals (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    legacy_id TEXT UNIQUE,
    full_name TEXT NOT NULL,
    nickname TEXT,
    gender gender_type DEFAULT 'unknown',
    date_of_birth DATE,
    date_of_death DATE,
    status individual_status DEFAULT 'living',
    birthplace TEXT,
    current_residence TEXT,
    occupation TEXT,
    biography TEXT,
    family_notes TEXT,
    generation INTEGER,
    branch TEXT,
    photo_url TEXT,
    confirmed BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id)
);

-- Relationships table
CREATE TABLE IF NOT EXISTS public.relationships (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    legacy_id TEXT UNIQUE,
    type relationship_type NOT NULL,
    person1_id UUID REFERENCES public.individuals(id) ON DELETE CASCADE,
    person2_id UUID REFERENCES public.individuals(id) ON DELETE CASCADE,
    parent_id UUID REFERENCES public.individuals(id) ON DELETE CASCADE,
    child_id UUID REFERENCES public.individuals(id) ON DELETE CASCADE,
    start_date DATE,
    end_date DATE,
    notes TEXT,
    confirmed BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    CONSTRAINT valid_relationship CHECK (
        (type = 'marriage' AND person1_id IS NOT NULL AND person2_id IS NOT NULL AND parent_id IS NULL AND child_id IS NULL) OR
        (type = 'parent-child' AND parent_id IS NOT NULL AND child_id IS NOT NULL AND person1_id IS NULL AND person2_id IS NULL) OR
        (type = 'sibling' AND person1_id IS NOT NULL AND person2_id IS NOT NULL AND parent_id IS NULL AND child_id IS NULL)
    )
);

-- Photos table for storing family photographs
CREATE TABLE IF NOT EXISTS public.photos (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    individual_id UUID REFERENCES public.individuals(id) ON DELETE CASCADE,
    storage_path TEXT NOT NULL,
    public_url TEXT,
    caption TEXT,
    uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    uploaded_by UUID REFERENCES auth.users(id)
);

-- Edit history table for tracking changes
CREATE TABLE IF NOT EXISTS public.edit_history (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    entity_type TEXT NOT NULL,
    entity_id UUID NOT NULL,
    action TEXT NOT NULL,
    old_data JSONB,
    new_data JSONB,
    edited_by UUID REFERENCES auth.users(id),
    edited_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Create storage bucket for photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('family-photos', 'family-photos', false)
ON CONFLICT (id) DO NOTHING;

-- Enable Row Level Security
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.individuals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.edit_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_profiles
CREATE POLICY "Users can view all profiles" ON public.user_profiles
    FOR SELECT USING (true);

CREATE POLICY "Users can update own profile" ON public.user_profiles
    FOR UPDATE USING (auth.uid() = id);

-- RLS Policies for individuals
CREATE POLICY "Anyone authenticated can view individuals" ON public.individuals
    FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Admins and editors can insert individuals" ON public.individuals
    FOR INSERT WITH CHECK (
        auth.uid() IN (
            SELECT id FROM public.user_profiles
            WHERE role IN ('admin', 'editor')
        )
    );

CREATE POLICY "Admins and editors can update individuals" ON public.individuals
    FOR UPDATE USING (
        auth.uid() IN (
            SELECT id FROM public.user_profiles
            WHERE role IN ('admin', 'editor')
        )
    );

CREATE POLICY "Admins can delete individuals" ON public.individuals
    FOR DELETE USING (
        auth.uid() IN (
            SELECT id FROM public.user_profiles
            WHERE role = 'admin'
        )
    );

-- RLS Policies for relationships
CREATE POLICY "Anyone authenticated can view relationships" ON public.relationships
    FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Admins and editors can insert relationships" ON public.relationships
    FOR INSERT WITH CHECK (
        auth.uid() IN (
            SELECT id FROM public.user_profiles
            WHERE role IN ('admin', 'editor')
        )
    );

CREATE POLICY "Admins and editors can update relationships" ON public.relationships
    FOR UPDATE USING (
        auth.uid() IN (
            SELECT id FROM public.user_profiles
            WHERE role IN ('admin', 'editor')
        )
    );

CREATE POLICY "Admins can delete relationships" ON public.relationships
    FOR DELETE USING (
        auth.uid() IN (
            SELECT id FROM public.user_profiles
            WHERE role = 'admin'
        )
    );

-- RLS Policies for photos
CREATE POLICY "Anyone authenticated can view photos" ON public.photos
    FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Admins and editors can insert photos" ON public.photos
    FOR INSERT WITH CHECK (
        auth.uid() IN (
            SELECT id FROM public.user_profiles
            WHERE role IN ('admin', 'editor')
        )
    );

CREATE POLICY "Admins and editors can delete photos" ON public.photos
    FOR DELETE USING (
        auth.uid() IN (
            SELECT id FROM public.user_profiles
            WHERE role IN ('admin', 'editor')
        )
    );

-- Storage policies for family-photos bucket
CREATE POLICY "Authenticated users can view photos"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'family-photos' AND auth.role() = 'authenticated');

CREATE POLICY "Admins and editors can upload photos"
    ON storage.objects FOR INSERT
    WITH CHECK (
        bucket_id = 'family-photos' AND
        auth.uid() IN (
            SELECT id FROM public.user_profiles
            WHERE role IN ('admin', 'editor')
        )
    );

CREATE POLICY "Admins and editors can delete photos"
    ON storage.objects FOR DELETE
    USING (
        bucket_id = 'family-photos' AND
        auth.uid() IN (
            SELECT id FROM public.user_profiles
            WHERE role IN ('admin', 'editor')
        )
    );

-- RLS Policies for edit_history
CREATE POLICY "Anyone authenticated can view edit history" ON public.edit_history
    FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "System can insert edit history" ON public.edit_history
    FOR INSERT WITH CHECK (true);

-- Create indexes for better performance
CREATE INDEX idx_individuals_branch ON public.individuals(branch);
CREATE INDEX idx_individuals_generation ON public.individuals(generation);
CREATE INDEX idx_individuals_status ON public.individuals(status);
CREATE INDEX idx_individuals_full_name ON public.individuals(full_name);
CREATE INDEX idx_relationships_type ON public.relationships(type);
CREATE INDEX idx_relationships_person1 ON public.relationships(person1_id);
CREATE INDEX idx_relationships_person2 ON public.relationships(person2_id);
CREATE INDEX idx_relationships_parent ON public.relationships(parent_id);
CREATE INDEX idx_relationships_child ON public.relationships(child_id);
CREATE INDEX idx_photos_individual ON public.photos(individual_id);

-- Create functions for automatic timestamp updates
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = TIMEZONE('utc'::text, NOW());
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_user_profiles_updated_at BEFORE UPDATE ON public.user_profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_individuals_updated_at BEFORE UPDATE ON public.individuals
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_relationships_updated_at BEFORE UPDATE ON public.relationships
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to log edit history
CREATE OR REPLACE FUNCTION log_edit_history()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.edit_history (entity_type, entity_id, action, new_data, edited_by)
        VALUES (TG_TABLE_NAME, NEW.id, 'INSERT', to_jsonb(NEW), auth.uid());
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO public.edit_history (entity_type, entity_id, action, old_data, new_data, edited_by)
        VALUES (TG_TABLE_NAME, NEW.id, 'UPDATE', to_jsonb(OLD), to_jsonb(NEW), auth.uid());
    ELSIF TG_OP = 'DELETE' THEN
        INSERT INTO public.edit_history (entity_type, entity_id, action, old_data, edited_by)
        VALUES (TG_TABLE_NAME, OLD.id, 'DELETE', to_jsonb(OLD), auth.uid());
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create triggers for edit history
CREATE TRIGGER individuals_edit_history AFTER INSERT OR UPDATE OR DELETE ON public.individuals
    FOR EACH ROW EXECUTE FUNCTION log_edit_history();

CREATE TRIGGER relationships_edit_history AFTER INSERT OR UPDATE OR DELETE ON public.relationships
    FOR EACH ROW EXECUTE FUNCTION log_edit_history();
