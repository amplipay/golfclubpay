'use client';

import React from 'react';
import { Box, Stack } from '@mui/material';
import SearchField from '@/components/common/SearchField';

type TableSearchCardProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  endAction?: React.ReactNode;
};

export default function TableSearchCard({
  value,
  onChange,
  placeholder = 'Search...',
  endAction,
}: TableSearchCardProps) {
  return (
    <Box sx={{ pb: 2 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        alignItems={{ xs: 'stretch', sm: 'center' }}
      >
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <SearchField value={value} onChange={onChange} placeholder={placeholder} />
        </Box>
        {endAction ? (
          <Box sx={{ width: { xs: '100%', sm: 240 }, flexShrink: 0 }}>{endAction}</Box>
        ) : null}
      </Stack>
    </Box>
  );
}
