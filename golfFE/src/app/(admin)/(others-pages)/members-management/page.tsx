'use client';
import { sortLatestFirst } from '@/utils/tableConfig';
import { filterBySearch } from '@/utils/searchFilter';

import React, { useState, useEffect } from 'react';
import {
    Stack,
    Button,
    Box,
    Typography,
    Card,
    IconButton,
    MenuItem,
    Popover,
    Select as MuiSelect,
    FormControl,
} from '@mui/material';
import { Add, MoreVert, Edit, Visibility, Delete } from '@mui/icons-material';
import { DataGrid, GridRenderCellParams } from '@mui/x-data-grid';
import TableStyle from '@/components/ui/table-style';
import TableSearchCard from '@/components/common/TableSearchCard';
import Badge from '@/components/ui/badge/Badge';
import Select from '@/components/form/Select';
import AddMember from '@/components/members-management/addMember';
import DeleteMember from '@/components/members-management/deleteMember';
import { getAllCustomer, updateCustomerStatus } from '@/services/customerService';
import Link from 'next/link';
import moment from 'moment';
import { toast } from 'react-toastify';

interface Member {
    _id: string;
    name: string;
    email: string;
    phone?: string;
    plan?: { _id: string; title: string } | null;
    course?: { _id: string; name: string } | null;
    status: boolean | string;
    role?: string;
    startDate?: string;
    profileType?: string;
}

export default function Member() {
    const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 });
    const [open, setOpen] = useState(false);
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const [rowData, setRowData] = useState<Member | null>(null);
    const [openDelete, setOpenDelete] = useState(false);
    const [members, setMembers] = useState<Member[]>([]);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');

    const statusFilterOptions = [
        { value: 'all', label: 'All Status' },
        { value: 'ACTIVE', label: 'Active' },
        { value: 'INACTIVE', label: 'Inactive' },
    ];

    const rowStatusOptions = [
        { value: 'ACTIVE', label: 'Active' },
        { value: 'INACTIVE', label: 'Inactive' },
    ];

    const normalizeStatus = (status: boolean | string | undefined) => {
        if (typeof status === 'boolean') return status ? 'ACTIVE' : 'INACTIVE';
        const value = String(status || 'INACTIVE').toUpperCase();
        return value === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE';
    };

    const handleStatusChange = async (memberId: string, nextStatus: string) => {
        const previous = normalizeStatus(members.find((m) => m._id === memberId)?.status);
        if (previous === nextStatus) return;

        setMembers((prev) =>
            prev.map((member) =>
                member._id === memberId ? { ...member, status: nextStatus } : member
            )
        );

        try {
            await updateCustomerStatus(memberId, nextStatus);
        } catch (error) {
            console.error('Error updating member status:', error);
            setMembers((prev) =>
                prev.map((member) =>
                    member._id === memberId ? { ...member, status: previous } : member
                )
            );
            toast.error('Failed to update member status.');
        }
    };

    const filteredMembers = filterBySearch(members, search).filter((row) => {
        if (statusFilter === 'all') return true;
        return normalizeStatus(row.status) === statusFilter;
    });

    const rows = sortLatestFirst(filteredMembers).map((row, index) => ({
        ...row,
        sNo: index + 1,
    }));

    const columns = [
        { field: 'sNo', headerName: 'S.No', width: 70 },
        { field: 'name', headerName: 'Name', flex: 1, minWidth: 140 },
        {
            field: 'email',
            headerName: 'Email',
            flex: 1.5,
            minWidth: 200,
            renderCell: (params: GridRenderCellParams) => (
                <Box display="flex" flexDirection="column">
                    <Typography variant="body2">{params.row.email}</Typography>
                    <Typography variant="body2" color="text.secondary" fontSize="0.85rem">
                        {params.row.phone}
                    </Typography>
                </Box>
            ),
        },
        {
            field: 'startDate',
            headerName: 'Start Date',
            flex: 1,
            minWidth: 120,
            renderCell: (params: GridRenderCellParams) => (
                params.row.startDate ? moment(params.row.startDate).format('MMM DD, YYYY') : 'N/A'
            ),
        },
        {
            field: 'plan', headerName: 'Plan', width: 120,
            renderCell: (params: GridRenderCellParams) => (
                <Typography variant="body2" mt={2}>
                    {params.row.plan?.title || 'N/A'}
                </Typography>
            ),
        },
        {
            field: 'profileType', headerName: 'Profile Type', width: 120,
            renderCell: (params: any) => {
                const value = params.value || '';
                const formattedValue =
                    value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
                return formattedValue;
            },
        },
        {
            field: 'status',
            headerName: 'Status',
            width: 150,
            sortable: false,
            renderCell: (params: GridRenderCellParams) => {
                const status = normalizeStatus(params.row.status);
                const badgeColor = status === 'ACTIVE' ? 'success' : 'error';

                return (
                    <FormControl size="small" fullWidth sx={{ my: 0.5 }}>
                        <MuiSelect
                            value={status}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => {
                                e.stopPropagation();
                                handleStatusChange(params.row._id, e.target.value as string);
                            }}
                            renderValue={() => (
                                <Badge size="sm" variant="light" color={badgeColor}>
                                    {status}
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
                                        color={option.value === 'ACTIVE' ? 'success' : 'error'}
                                    >
                                        {option.label.toUpperCase()}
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
            renderCell: (params: GridRenderCellParams<Member>) => {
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
                                href={params?.row?._id ? `/members-management/${params.row._id}` : "#"}
                                sx={{ color: "blue" }}
                            >
                                <Visibility fontSize="small" style={{ marginRight: 8 }} /> View
                            </MenuItem>
                            <MenuItem onClick={handleDelete} sx={{ color: 'error.main' }}>
                                <Delete fontSize="small" style={{ marginRight: 8 }} /> Delete
                            </MenuItem>
                        </Popover>
                    </>
                );
            }
        }
    ];

    const handleClick = (event: React.MouseEvent<HTMLElement>, row: Member) => {
        setAnchorEl(event.currentTarget);
        setRowData(row);
    };
    const handleClosePopover = () => {
        setAnchorEl(null);
    };

    const handleOpenEdit = () => {
        setOpen(true);
        handleClosePopover();
    };

    const handleOpenAdd = () => {
        setRowData(null);
        setOpen(true);
    };

    const handleCloseAdd = () => {
        setOpen(false);
        setRowData(null);
    };

    const handleDelete = () => {
        setOpenDelete(true);
        handleClosePopover();
    };

    const handleCloseDelete = () => {
        setOpenDelete(false);
        setRowData(null);
        handleClosePopover();
    };

    const fetchMembers = async () => {
        try {
            const response = await getAllCustomer() as unknown as Member[];
            const filterData = response?.filter((member: Member) => member?.role === "member")
            setMembers(filterData as Member[]);
        } catch (error) {
            console.error('Error fetching members:', error);
        }
    };

    useEffect(() => {
        fetchMembers();
    }, [open, openDelete]);

    return (
        <>
            <AddMember open={open} handleClose={handleCloseAdd} data={rowData} />
            <DeleteMember open={openDelete} handleClose={handleCloseDelete} id={rowData?._id || ''} />
            <Box sx={{ width: '100%', minWidth: 0 }}>
                <Stack direction="row" alignItems="center" mb={3} justifyContent="space-between">
                    <Typography variant="h6">Member Management</Typography>
                    <Button variant="contained" startIcon={<Add />} onClick={handleOpenAdd} sx={{ textTransform: 'none' }}>
                        New Member
                    </Button>
                </Stack>

                <TableSearchCard
                    value={search}
                    onChange={(value) => {
                        setSearch(value);
                        setPaginationModel((prev) => ({ ...prev, page: 0 }));
                    }}
                    placeholder="Search members..."
                    endAction={
                        <Select
                            options={statusFilterOptions}
                            value={statusFilter}
                            placeholder="Member Status"
                            onChange={(value) => {
                                setStatusFilter(value);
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
                            getRowId={(row) => row._id}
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
