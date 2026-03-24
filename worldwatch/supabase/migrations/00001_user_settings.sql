-- WorldWatch Supabase Migration
-- Optional: Only needed if you want user settings persistence

-- User settings table
CREATE TABLE IF NOT EXISTS user_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users ON DELETE CASCADE,
  
  -- Layer visibility preferences
  layer_visibility JSONB DEFAULT '{
    "aircraft": true,
    "ships": false,
    "satellites": false,
    "earthquakes": true,
    "wildfires": false,
    "weather": false,
    "news": false,
    "conflicts": false,
    "infrastructure": false
  }'::jsonb,
  
  -- UI preferences
  theme VARCHAR(20) DEFAULT 'dark',
  show_labels BOOLEAN DEFAULT true,
  
  -- Default camera position
  default_view JSONB DEFAULT '{
    "latitude": 20,
    "longitude": 0,
    "altitude": 20000000
  }'::jsonb,
  
  -- Refresh intervals (ms)
  refresh_intervals JSONB DEFAULT '{
    "aircraft": 30000,
    "earthquakes": 60000,
    "weather": 300000
  }'::jsonb,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(user_id)
);

-- Saved views (bookmarked locations)
CREATE TABLE IF NOT EXISTS saved_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users ON DELETE CASCADE,
  
  name VARCHAR(255) NOT NULL,
  description TEXT,
  
  -- Camera position
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  altitude DOUBLE PRECISION NOT NULL,
  heading DOUBLE PRECISION DEFAULT 0,
  pitch DOUBLE PRECISION DEFAULT -90,
  roll `DOUBLE PRECISION DEFAULT 0,
  
  -- Optional: layers to enable for this view
  enabled_layers JSONB DEFAULT '[]'::jsonb,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_views ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Users can only access their own data
CREATE POLICY "Users can view own settings"
  ON user_settings FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own settings"
  ON user_settings FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own settings"
  ON user_settings FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view own saved views"
  ON saved_views FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own saved views"
  ON saved_views FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own saved views"
  ON saved_views FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own saved views"
  ON saved_views FOR DELETE
  USING (auth.uid() = user_id);

-- Indexes
CREATE INDEX idx_user_settings_user_id ON user_settings(user_id);
CREATE INDEX idx_saved_views_user_id ON saved_views(user_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_user_settings_updated_at
  BEFORE UPDATE ON user_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_saved_views_updated_at
  BEFORE UPDATE ON saved_views
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
