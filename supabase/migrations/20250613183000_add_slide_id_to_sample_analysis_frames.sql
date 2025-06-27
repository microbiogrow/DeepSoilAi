ALTER TABLE public.sample_analysis_frames
ADD COLUMN slide_id UUID REFERENCES public.slides(id); 