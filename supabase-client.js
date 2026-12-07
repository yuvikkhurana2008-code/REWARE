import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const projectUrl = "https://hwlzopsruavkvjsueojg.supabase.co";
const publishableKey = "sb_publishable_1mXsF7ihshCRbJ0mFVteoA_yqcK0Lrz";

export const supabase = createClient(projectUrl, publishableKey);