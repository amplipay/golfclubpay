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
import { Add, Delete, MoreVert, Edit, Schedule, CheckCircle } from '@mui/icons-material';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
import TableStyle from '@/components/ui/table-style';
import TableSearchCard from '@/components/common/TableSearchCard';
import Badge from '@/components/ui/badge/Badge';
import Select from '@/components/form/Select';
import AddEmployee from '@/components/staff-management/addStaff';
import DeleteStaff from '@/components/staff-management/deleteStaff';
import { getAllStaff, changeAvailabilityStatus } from '@/services/staffService';
import Image from 'next/image';
import Link from 'next/link';
import WorkingShiftChanger from '@/components/staff-management/changeShift';
import ChangeAvailability from '@/components/staff-management/changeStatus';
import { toast } from 'react-toastify';

interface StaffMember {
    _id: string;
    profileImg?: string;
    name: string;
    email: string;
    jobTitle: string;
    department: string;
    dateOfJoining: string;
    title: string;
    workShift: string;
    availabilityStatus: string;
}

type StatusColor = 'success' | 'info' | 'warning' | 'error' | 'light';

const STATUS_COLOR_MAP: Record<string, StatusColor> = {
    available: 'success',
    assigned: 'info',
    onleave: 'warning',
    inactive: 'error',
};

const STATUS_LABEL_MAP: Record<string, string> = {
    available: 'Available',
    assigned: 'Assigned',
    onleave: 'On Leave',
    inactive: 'Inactive',
};

export default function StaffManagement() {
    const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 });
    const [open, setOpen] = useState(false);
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const [rowData, setRowData] = useState<StaffMember | null>(null);
    const [openDelete, setOpenDelete] = useState(false);
    const [openWorkingShift, setWorkingShiftModal] = useState(false);
    const [openStatusChange, setOpenStatusChange] = useState(false);
    const [staff, setStaffMembers] = useState<StaffMember[]>([]);
    const [search, setSearch] = useState('');
    const [staffStatus, setStaffStatus] = useState('all');

    const staffAvailabilityStatus = [
        { value: 'all', label: 'All Status' },
        { value: 'available', label: 'Available' },
        { value: 'assigned', label: 'Assigned' },
        { value: 'onleave', label: 'On Leave' },
        { value: 'inactive', label: 'Inactive' },
    ];

    const rowStatusOptions = [
        { value: 'available', label: 'Available' },
        { value: 'assigned', label: 'Assigned' },
        { value: 'onleave', label: 'On Leave' },
        { value: 'inactive', label: 'Inactive' },
    ];

    const handleStatusChange = async (staffId: string, nextStatus: string) => {
        const previous = staff.find((s) => s._id === staffId)?.availabilityStatus;
        if (previous === nextStatus) return;

        setStaffMembers((prev) =>
            prev.map((member) =>
                member._id === staffId
                    ? { ...member, availabilityStatus: nextStatus }
                    : member
            )
        );

        try {
            await changeAvailabilityStatus(staffId, nextStatus);
        } catch (error) {
            console.error('Error updating staff status:', error);
            setStaffMembers((prev) =>
                prev.map((member) =>
                    member._id === staffId
                        ? { ...member, availabilityStatus: previous || 'available' }
                        : member
                )
            );
            toast.error('Failed to update staff status.');
        }
    };

    const filteredStaff = filterBySearch(staff, search).filter((row) => {
        if (staffStatus === 'all') return true;
        return row.availabilityStatus === staffStatus;
    });

    const rows = sortLatestFirst(filteredStaff).map((row, index) => ({
        ...row,
        sNo: index + 1,
    }));

    const columns: GridColDef[] = [
        { field: 'sNo', headerName: 'S.No', width: 70 },
        {
            field: 'profileImg',
            headerName: 'Image',
            width: 70,
            sortable: false,
            renderCell: (params: { row: StaffMember }) => {
                const imgSrc = params.row.profileImg
                    ? `${process.env.NEXT_PUBLIC_API_IMG_URL}${params.row.profileImg}`
                    : '';

                return (
                    <Image
                        src={imgSrc}
                        alt={params.row.name || 'Profile'}
                        width={40}
                        height={40}
                        style={{ borderRadius: 4, objectFit: 'cover' }}
                    />
                );
            },
        },
        {
            field: 'name',
            headerName: 'Name',
            flex: 1,
            minWidth: 140,
            renderCell: (params) => (
                <Link
                    href={`/staff-management/${params.row._id}`}
                    style={{
                        color: '#1976d2',
                        textDecoration: 'underline',
                        cursor: 'pointer',
                    }}
                >
                    {params?.row?.name}
                </Link>
            ),
        },
        { field: 'email', headerName: 'Email', flex: 1, minWidth: 180 },
        { field: 'jobTitle', headerName: 'Job Title', flex: 1, minWidth: 130 },
        { field: 'department', headerName: 'Department', flex: 1, minWidth: 130 },
        { field: 'workShift', headerName: 'Shift', flex: 1, minWidth: 110 },
        {
            field: 'availabilityStatus',
            headerName: 'Status',
            flex: 1,
            minWidth: 160,
            sortable: false,
            renderCell: (params) => {
                const status = params.row.availabilityStatus || 'available';
                const badgeColor = STATUS_COLOR_MAP[status] || 'light';
                const label = STATUS_LABEL_MAP[status] || status;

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
            renderCell: (params) => {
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
                                onClick={() => handleOpenWorkingShift(params.row)}
                                sx={{ color: 'blue' }}
                            >
                                <Schedule fontSize="small" style={{ marginRight: 8 }} /> Change Shift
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

    const handleClick = (event: React.MouseEvent<HTMLElement>, row: StaffMember) => {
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

    const handleOpenWorkingShift = (row: StaffMember) => {
        setRowData(row);
        setWorkingShiftModal(true);
    };

    const handleCloseWorkingShift = () => {
        setWorkingShiftModal(false);
        setRowData(null);
        handleClosePopover();
    };

    const handleDelete = () => {
        setOpenDelete(true);
    };

    const handleCloseDelete = () => {
        setOpenDelete(false);
        setRowData(null);
        handleClosePopover();
    };

    const fetchStaff = async () => {
        try {
            const response = await getAllStaff();
            setStaffMembers(response as StaffMember[]);
        } catch (error) {
            console.error('Error fetching staff:', error);
        }
    };

    useEffect(() => {
        fetchStaff();
    }, [open, openDelete, openWorkingShift, openStatusChange]);

    return (
        <>
            <AddEmployee open={open} handleClose={handleCloseAdd} data={rowData ?? undefined} />
            <DeleteStaff open={openDelete} handleClose={handleCloseDelete} id={rowData?._id || ''} />
            <WorkingShiftChanger
                open={openWorkingShift}
                handleClose={handleCloseWorkingShift}
                id={rowData?._id || ''}
                currentStatus={rowData?.workShift}
            />

            <Box sx={{ width: '100%', minWidth: 0 }}>
                <Stack direction="row" alignItems="center" mb={3} justifyContent="space-between">
                    <Typography variant="h6">Staff Management</Typography>
                    <Button
                        variant="contained"
                        startIcon={<Add />}
                        onClick={handleOpenAdd}
                        sx={{ textTransform: 'none' }}
                    >
                        New Staff
                    </Button>
                </Stack>

                <TableSearchCard
                    value={search}
                    onChange={(value) => {
                        setSearch(value);
                        setPaginationModel((prev) => ({ ...prev, page: 0 }));
                    }}
                    placeholder="Search staff..."
                    endAction={
                        <Select
                            options={staffAvailabilityStatus}
                            value={staffStatus}
                            className="h-10"
                            onChange={(value) => {
                                setStaffStatus(value);
                                setPaginationModel((prev) => ({ ...prev, page: 0 }));
                            }}
                            placeholder="Staff Status"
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
