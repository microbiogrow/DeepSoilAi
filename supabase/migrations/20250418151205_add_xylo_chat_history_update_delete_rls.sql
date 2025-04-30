    -- Policy: Allow users to update their own chat history entries
    CREATE POLICY "Allow individual user UPDATE access"
    ON public.xylo_chat_history
    FOR UPDATE
    USING (auth.uid() = user_id)  -- Ensures they can only target rows they own
    WITH CHECK (auth.uid() = user_id); -- Ensures they can't change the owner

    -- Policy: Allow users to delete their own chat history entries
    CREATE POLICY "Allow individual user DELETE access"
    ON public.xylo_chat_history
    FOR DELETE
    USING (auth.uid() = user_id); -- Ensures they can only delete rows they own