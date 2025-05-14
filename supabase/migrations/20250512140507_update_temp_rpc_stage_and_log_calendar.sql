-- Simplified test function
CREATE OR REPLACE FUNCTION public.test_simple_function()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE NOTICE 'Test simple function executed.';
    RETURN 'Test successful';
END;
$$;