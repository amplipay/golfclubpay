'use client';
import { sortLatestFirst } from '@/utils/tableConfig';
import { filterBySearch } from '@/utils/searchFilter';

import React, { useState, useEffect } from 'react';
import {
    Stack,
    Button,
    Typography,
    Card,
    IconButton,
    Popover,
    MenuItem,
    Box,
    Select as MuiSelect,
    FormControl,
} from '@mui/material';
import { Add, Edit, Delete, MoreVert } from '@mui/icons-material';
import { DataGrid } from '@mui/x-data-grid';
import TableStyle from '@/components/ui/table-style';
import TableSearchCard from '@/components/common/TableSearchCard';
import Badge from '@/components/ui/badge/Badge';
import Select from '@/components/form/Select';
import AddPlayers from '@/components/players/addPlayers';
import { getPlayer, updatePlayerStatus } from '@/services/playersService';
import DeletePlayer from '@/components/players/deletePlayers';
import { toast } from 'react-toastify';

type StatusColor = 'success' | 'info' | 'warning' | 'error' | 'light';

const STATUS_COLOR_MAP: Record<string, StatusColor> = {
    registered: 'warning',
    enrolled: 'info',
    active: 'success',
    inactive: 'error',
};

const STATUS_LABEL_MAP: Record<string, string> = {
    registered: 'Registered',
    enrolled: 'Enrolled',
    active: 'Active',
    inactive: 'Inactive',
};

export default function Players() {
    const [open, setOpen] = useState(false);
    const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 });
    const [player, setPlayer] = useState<any[]>([]);
    const [search, setSearch] = useState('');
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const [rowData, setRowData] = useState<any>(null);
    const [openDelete, setOpenDelete] = useState(false);
    const [status, setStatus] = useState('all');

    const playerStatuses = [
        { value: 'all', label: 'All Status' },
        { value: 'registered', label: 'Registered' },
        { value: 'enrolled', label: 'Enrolled' },
        { value: 'active', label: 'Active' },
        { value: 'inactive', label: 'Inactive' },
    ];

    const rowStatusOptions = [
        { value: 'registered', label: 'Registered' },
        { value: 'enrolled', label: 'Enrolled' },
        { value: 'active', label: 'Active' },
        { value: 'inactive', label: 'Inactive' },
    ];

    const handleStatusChange = async (playerId: string, nextStatus: string) => {
        const previous = player.find((p) => p._id === playerId)?.status;
        if (previous === nextStatus) return;

        setPlayer((prev) =>
            prev.map((item) =>
                item._id === playerId ? { ...item, status: nextStatus } : item
            )
        );

        try {
            await updatePlayerStatus(playerId, nextStatus);
        } catch (error) {
            console.error('Error updating player status:', error);
            setPlayer((prev) =>
                prev.map((item) =>
                    item._id === playerId
                        ? { ...item, status: previous || 'registered' }
                        : item
                )
            );
            toast.error('Failed to update player status.');
        }
    };

    const handleOpenAdd = () => {
        setOpen(true);
    };

    const handleCloseAdd = () => {
        setOpen(false);
        setRowData(null);
    };

    const handleClosePopover = () => {
        setAnchorEl(null);
    };

    const handleOpenEdit = () => {
        setOpen(true);
        handleClosePopover();
    };

    const handleClick = (event: React.MouseEvent<HTMLElement>, row: any) => {
        setAnchorEl(event.currentTarget);
        setRowData(row);
    };

    const handleDelete = () => {
        setOpenDelete(true);
    };

    const handleCloseDelete = () => {
        setOpenDelete(false);
        setRowData(null);
        handleClosePopover();
    };

    const filteredStatus = filterBySearch(player, search).filter((row) => {
        if (status === 'all') return true;
        return row?.status === status;
    });

    const rows = sortLatestFirst(filteredStatus).map((row, index) => ({
        ...row,
        sNo: index + 1,
    }));

    const columns = [
        { field: 'sNo', headerName: 'S.No', width: 70, sortable: false },
        {
            field: 'profileImage',
            headerName: 'Image',
            width: 80,
            renderCell: (params: any) => {
                const imageUrl = params.value
                    ? `${process.env.NEXT_PUBLIC_API_IMG_URL}${params.value}`
                    : '/default-avatar.png';

                return (
                    <img
                        src={imageUrl}
                        alt="Profile"
                        style={{
                            width: 40,
                            height: 40,
                            borderRadius: '50%',
                            objectFit: 'cover',
                        }}
                    />
                );
            },
        },
        {
            field: 'name',
            headerName: 'Name',
            flex: 1,
            minWidth: 140,
            renderCell: (params: any) => params.row.name,
        },
        {
            field: 'email',
            headerName: 'Contact Details',
            flex: 1.5,
            minWidth: 180,
            renderCell: (params: any) => (
                <Box display="flex" flexDirection="column">
                    <Typography variant="body2" color="text.secondary" fontSize="0.85rem">
                        {params.row.phone}
                    </Typography>
                    <Typography variant="body2">{params.row.email}</Typography>
                </Box>
            ),
        },
        {
            field: 'gender',
            headerName: 'Gender',
            flex: 1,
            minWidth: 90,
            renderCell: (params: any) => params.row.gender,
        },
        {
            field: 'age',
            headerName: 'Age',
            flex: 1,
            minWidth: 70,
            renderCell: (params: any) => params.row.age,
        },
        {
            field: 'status',
            headerName: 'Status',
            flex: 1,
            minWidth: 150,
            sortable: false,
            renderCell: (params: any) => {
                const current = params.row.status || 'registered';
                const badgeColor = STATUS_COLOR_MAP[current] || 'light';
                const label = STATUS_LABEL_MAP[current] || current;

                return (
                    <FormControl size="small" fullWidth sx={{ my: 0.5 }}>
                        <MuiSelect
                            value={current}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => {
                                e.stopPropagation();
                                handleStatusChange(params.row._id, e.target.value as string);
                            }}
                            renderValue={() => (
                                <Badge size="sm" variant="light" color={badgeColor}>
                                    {label}
                                </Badge>
                            )}
                            sx={{
                                height: 36,
                                '& .MuiOutlinedInput-notchedOutline': {
                                    borderColor: 'transparent',
                                },
                                '&:hover .MuiOutlinedInput-notchedOutline': {
                                    borderColor: 'divider',
                                },
                                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                                    borderColor: 'primary.main',
                                },
                                '& .MuiSelect-select': {
                                    display: 'flex',
                                    alignItems: 'center',
                                    py: 0.5,
                                },
                            }}
                        >
                            {rowStatusOptions.map((option) => (
                                <MenuItem key={option.value} value={option.value} sx={{ py: 1 }}>
                                    <Badge
                                        size="sm"
                                        variant="light"
                                        color={STATUS_COLOR_MAP[option.value] || 'light'}
                                    >
                                        {option.label}
                                    </Badge>
                                </MenuItem>
                            ))}
                        </MuiSelect>
                    </FormControl>
                );
            },
        },
        {
            field: 'action',
            headerName: 'Action',
            width: 80,
            sortable: false,
            renderCell: (params: any) => {
                return (
                    <>
                        <IconButton onClick={(e) => handleClick(e, params.row)}>
                            <MoreVert fontSize="small" />
                        </IconButton>
                        <Popover
                            open={Boolean(anchorEl) && rowData?._id === params.row._id}
                            anchorEl={anchorEl}
                            onClose={handleClosePopover}
                            anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                        >
                            <MenuItem onClick={handleOpenEdit}>
                                <Edit fontSize="small" style={{ marginRight: 8 }} /> Edit
                            </MenuItem>
                            <MenuItem onClick={handleDelete} sx={{ color: 'red' }}>
                                <Delete fontSize="small" style={{ marginRight: 8 }} /> Delete
                            </MenuItem>
                        </Popover>
                    </>
                );
            },
        },
    ];

    const fetchPlayers = async () => {
        try {
            const response = (await getPlayer()) as any[];
            setPlayer(response);
        } catch (error) {
            console.error('Error fetching players:', error);
        }
    };

    useEffect(() => {
        fetchPlayers();
    }, [open, openDelete]);

    return (
        <>
            <AddPlayers open={open} handleClose={handleCloseAdd} data={rowData} />
            <DeletePlayer open={openDelete} handleClose={handleCloseDelete} id={rowData?._id || ''} />
            <Box sx={{ width: '100%', minWidth: 0 }}>
                <Stack direction="row" alignItems="center" mb={3} justifyContent="space-between">
                    <Typography variant="h6">Player Management</Typography>
                    <Button
                        variant="contained"
                        startIcon={<Add />}
                        onClick={handleOpenAdd}
                        sx={{ textTransform: 'none' }}
                    >
                        New Player
                    </Button>
                </Stack>

                <TableSearchCard
                    value={search}
                    onChange={(value) => {
                        setSearch(value);
                        setPaginationModel((prev) => ({ ...prev, page: 0 }));
                    }}
                    placeholder="Search players..."
                    endAction={
                        <Select
                            options={playerStatuses}
                            value={status}
                            className="h-10"
                            placeholder="Player Status"
                            onChange={(value) => {
                                setStatus(value);
                                setPaginationModel((prev) => ({ ...prev, page: 0 }));
                            }}
                        />
                    }
                />
                <TableStyle>
                    <Card sx={{ width: '100%' }}>
                        <DataGrid
                            rows={rows}
                            columns={columns}
                            pagination
                            paginationModel={paginationModel}
                            onPaginationModelChange={setPaginationModel}
                            pageSizeOptions={[10, 20, 50, 100]}
                            getRowId={(row) => row?._id}
                            sx={{
                                border: 0,
                                width: '100%',
                                '& .MuiDataGrid-row': {
                                    borderBottom: '1px solid #eee',
                                },
                                '& .MuiDataGrid-columnHeaders': {
                                    backgroundColor: '#fafafa',
                                    fontWeight: 'bold',
                                },
                            }}
                        />
                    </Card>
                </TableStyle>
            </Box>
        </>
    );
}
