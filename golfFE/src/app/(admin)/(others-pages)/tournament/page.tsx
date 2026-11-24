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
import { Add, Edit, Delete, MoreVert, Visibility } from '@mui/icons-material';
import { DataGrid } from '@mui/x-data-grid';
import TableStyle from '@/components/ui/table-style';
import TableSearchCard from '@/components/common/TableSearchCard';
import Badge from '@/components/ui/badge/Badge';
import Select from '@/components/form/Select';
import moment from 'moment';
import AddTournament from '@/components/tournament/addTournament';
import { getTournament, changeTournamentStatus } from '@/services/tournamentService';
import Link from 'next/link';
import CancelTournament from '@/components/tournament/cancelTournament';
import AssignPlayerToTournament from '@/components/tournament/assignPlayerForTournament';
import { toast } from 'react-toastify';

type StatusColor = 'success' | 'info' | 'warning' | 'error' | 'light';

const STATUS_COLOR_MAP: Record<string, StatusColor> = {
    planned: 'warning',
    ongoing: 'info',
    completed: 'success',
};

const STATUS_LABEL_MAP: Record<string, string> = {
    planned: 'Planned',
    ongoing: 'Ongoing',
    completed: 'Completed',
};

export default function Tournament() {
    const [open, setOpen] = useState(false);
    const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 });
    const [timeSlot, setTimeSlot] = useState<any[]>([]);
    const [search, setSearch] = useState('');
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const [rowData, setRowData] = useState<any>(null);
    const [openDelete, setOpenDelete] = useState(false);
    const [assignPlayerOpen, setAssignPlayerOpen] = useState(false);
    const [openStatusChange, setOpenStatusChange] = useState(false);
    const [status, setStatus] = useState('all');

    const tournamentStatuses = [
        { value: 'all', label: 'All Status' },
        { value: 'planned', label: 'Planned' },
        { value: 'ongoing', label: 'Ongoing' },
        { value: 'completed', label: 'Completed' },
    ];

    const rowStatusOptions = [
        { value: 'planned', label: 'Planned' },
        { value: 'ongoing', label: 'Ongoing' },
        { value: 'completed', label: 'Completed' },
    ];

    const handleStatusChange = async (tournamentId: string, nextStatus: string) => {
        const previous = timeSlot.find((t) => t._id === tournamentId)?.status;
        if (previous === nextStatus) return;

        setTimeSlot((prev) =>
            prev.map((item) =>
                item._id === tournamentId ? { ...item, status: nextStatus } : item
            )
        );

        try {
            await changeTournamentStatus(tournamentId, nextStatus);
        } catch (error) {
            console.error('Error updating tournament status:', error);
            setTimeSlot((prev) =>
                prev.map((item) =>
                    item._id === tournamentId
                        ? { ...item, status: previous || 'planned' }
                        : item
                )
            );
            toast.error('Failed to update tournament status.');
        }
    };

    const handleOpenAdd = () => {
        setOpen(true);
    };

    const handleCloseAdd = () => {
        setOpen(false);
        setRowData(null);
    };

    const handleOpenAssignPlayer = (row: any) => {
        setRowData(row);
        setAssignPlayerOpen(true);
    };

    const handleCloseAssignPlayer = () => {
        setRowData(null);
        setAssignPlayerOpen(false);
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

    const filteredStatus = filterBySearch(timeSlot, search).filter((row) => {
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
            field: 'name',
            headerName: 'Name',
            flex: 1,
            minWidth: 150,
            renderCell: (params: any) => params.row.name,
        },
        {
            field: 'startDate',
            headerName: 'Start Date',
            flex: 1,
            minWidth: 120,
            renderCell: (params: any) => moment(params?.row?.startDate).format('MM/DD/YYYY'),
        },
        {
            field: 'endDate',
            headerName: 'End Date',
            flex: 1,
            minWidth: 120,
            renderCell: (params: any) => moment(params?.row?.endDate).format('MM/DD/YYYY'),
        },
        {
            field: 'location',
            headerName: 'Location',
            flex: 1,
            minWidth: 130,
            renderCell: (params: any) => params.row.location,
        },
        {
            field: 'participants',
            headerName: 'Participants',
            flex: 1,
            minWidth: 110,
            renderCell: (params: any) => {
                const play = params.row.participantsPlay ?? 0;
                const required = params.row.participantsRequired ?? 0;
                return (
                    <Box
                        display="flex"
                        alignItems="center"
                        justifyContent="center"
                        height="100%"
                        width="100%"
                    >
                        <Typography variant="body2" sx={{ lineHeight: 1.5, fontSize: '14px' }}>
                            {play} / {required}
                        </Typography>
                    </Box>
                );
            },
        },
        {
            field: 'status',
            headerName: 'Status',
            flex: 1,
            minWidth: 150,
            sortable: false,
            renderCell: (params: any) => {
                const current = params.row.status || 'planned';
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
            field: 'addPlayers',
            headerName: 'Add Players',
            width: 140,
            sortable: false,
            renderCell: (params: any) => {
                const required = params.row.participantsRequired ?? 0;
                const isDisabled = required === 0;

                return (
                    <Button
                        variant="outlined"
                        color="info"
                        size="small"
                        sx={{ textTransform: 'none' }}
                        disabled={isDisabled}
                        onClick={() => handleOpenAssignPlayer(params.row)}
                    >
                        {isDisabled ? 'Full' : 'Add Players'}
                    </Button>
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
                            <MenuItem
                                component={Link}
                                href={params?.row?._id ? `/tournament/${params.row._id}` : '#'}
                                sx={{ color: 'blue' }}
                            >
                                <Visibility fontSize="small" style={{ marginRight: 8 }} /> View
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

    const fetchTournament = async () => {
        try {
            const response = (await getTournament()) as any[];
            setTimeSlot(response);
        } catch (error) {
            console.error('Error fetching tournament:', error);
        }
    };

    useEffect(() => {
        fetchTournament();
    }, [open, openDelete, openStatusChange, assignPlayerOpen]);

    return (
        <>
            <AssignPlayerToTournament
                open={assignPlayerOpen}
                handleClose={handleCloseAssignPlayer}
                data={rowData}
            />
            <AddTournament open={open} handleClose={handleCloseAdd} data={rowData} />
            <CancelTournament open={openDelete} handleClose={handleCloseDelete} id={rowData?._id || ''} />
            <Box sx={{ width: '100%', minWidth: 0 }}>
                <Stack direction="row" alignItems="center" mb={3} justifyContent="space-between">
                    <Typography variant="h6">Tournament Management</Typography>
                    <Button
                        variant="contained"
                        startIcon={<Add />}
                        onClick={handleOpenAdd}
                        sx={{ textTransform: 'none' }}
                    >
                        New Event
                    </Button>
                </Stack>

                <TableSearchCard
                    value={search}
                    onChange={(value) => {
                        setSearch(value);
                        setPaginationModel((prev) => ({ ...prev, page: 0 }));
                    }}
                    placeholder="Search tournaments..."
                    endAction={
                        <Select
                            options={tournamentStatuses}
                            value={status}
                            placeholder="Tournament Status"
                            onChange={(value) => {
                                setStatus(value);
                                setPaginationModel((prev) => ({ ...prev, page: 0 }));
                            }}
                            className="h-10"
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
