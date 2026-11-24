'use client';
import { sortLatestFirst } from '@/utils/tableConfig';
import { filterBySearch } from '@/utils/searchFilter';

import React, { useState, useEffect } from 'react';
import {
    Stack,
    Button,
    Typography,
    Card,
    Box,
    IconButton,
    Popover,
    MenuItem,
    Select as MuiSelect,
    FormControl,
} from '@mui/material';
import {
    Add,
    Delete,
    MoreVert,
    Edit,
    EventAvailable,
    Person,
    Payment,
} from '@mui/icons-material';
import { DataGrid, GridRenderCellParams } from '@mui/x-data-grid';
import TableStyle from '@/components/ui/table-style';
import TableSearchCard from '@/components/common/TableSearchCard';
import DeleteBooking from '@/components/guest/deleteBooking';
import { getAllCourses } from '@/services/courseService';
import TeeTimeBooking from '@/components/tee-time-management/addTeeTimeBooking';
import moment from "moment";
import { getBooking, updateBookingStatus } from '@/services/bookingService';
import Link from 'next/link';
import AssignSlotModalWithTabs from '@/components/tee-time-management/assignSlotOptionModal';
import AssignCaddy from '@/components/tee-time-management/assignCaddy';
import AddPayment from '@/components/payment/addPayment';
import Select from '@/components/form/Select';
import { toast } from 'react-toastify';
import Badge from '@/components/ui/badge/Badge';

interface Booking {
    _id: string;
    customerId?: {
        _id?: string;
        name?: string;
        email?: string;
        phone?: string;
        role?: string;
        startDate?: string;
    };
    name?: string;
    email?: string;
    phone?: string;
    course?: {
        _id?: string;
        name?: string;
    };
    startDateTime: string;
    endDateTime: string;
    groupSize?: number | string;
    isCaddy?: boolean;
    caddyCart?: boolean;
    caddyId?: string;
    specialInfo?: string;
    startTime?: string;
    endTime?: string;
    bookingType?: string;
    bookingStatus?: string;
    paymentStatus?: string;
    createdAt?: string;
};

export default function TeeTimeManagement() {
    const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 });
    const [open, setOpen] = useState(false);
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const [rowData, setRowData] = useState<Booking | null>(null);
    const [openDelete, setOpenDelete] = useState(false);
    const [bookings, setBookings] = useState<Booking[]>([]);
    const [search, setSearch] = useState('');
    const [openAssignSlot, setOpenAssignSlot] = useState(false);
    const [slotsAvailable, setSlotsAvailable] = useState<boolean | null>(null);
    const [openAssignCaddy, setOpenAssignCaddy] = useState(false);
    const [openPayment, setOpenPayment] = useState(false);
    const [bookingStatus, setBookingStatus] = useState('all');

    const bookingStatusOptions = [
        { value: 'all', label: 'All Status' },
        { value: 'pending', label: 'Pending' },
        { value: 'confirmed', label: 'Confirmed' },
        { value: 'canceled', label: 'Cancelled' },
        { value: 'completed', label: 'Completed' },
    ];

    const rowStatusOptions = [
        { value: 'pending', label: 'Pending' },
        { value: 'confirmed', label: 'Confirmed' },
        { value: 'canceled', label: 'Cancelled' },
        { value: 'completed', label: 'Completed' },
    ];

    const handleStatusChange = async (bookingId: string, nextStatus: string) => {
        const previous = bookings.find((b) => b._id === bookingId)?.bookingStatus;
        if (previous === nextStatus) return;

        setBookings((prev) =>
            prev.map((booking) =>
                booking._id === bookingId
                    ? { ...booking, bookingStatus: nextStatus }
                    : booking
            )
        );

        try {
            await updateBookingStatus(bookingId, nextStatus);
        } catch (error) {
            console.error('Error updating booking status:', error);
            setBookings((prev) =>
                prev.map((booking) =>
                    booking._id === bookingId
                        ? { ...booking, bookingStatus: previous }
                        : booking
                )
            );
            toast.error('Failed to update booking status.');
        }
    };

    const filteredBookings = filterBySearch(bookings, search).filter((row) => {
        if (bookingStatus === 'all') return true;
        return row.bookingStatus === bookingStatus;
    });

    const rows = sortLatestFirst(filteredBookings).map((row, index) => ({
        ...row,
        sNo: index + 1,
        name: row.customerId ? row.customerId.name : row.name,
        courseName: row.course?.name || '',
        startDate: row.createdAt
            ? moment(row.createdAt).format('DD-MM-YYYY')
            : row.startDateTime
                ? moment(row.startDateTime).format('DD-MM-YYYY')
                : row.customerId?.startDate
                    ? moment(row.customerId.startDate).format('DD-MM-YYYY')
                    : '',
        slotTiming: row.startTime ? `${moment(row.startTime).format('HH:mm')} to ${moment(row.endTime).format('HH:mm')}` : '- -',
    }));

    const handleOpenPayment = (row: any) => {
        setRowData(row);
        setOpenPayment(true);
    }

    const handleClosePayment = () => {
        setRowData(null);
        setOpenPayment(false);
    }

    const columns = [
        { field: 'sNo', headerName: 'S.No', width: 70, sortable: false },
        {
            field: 'name',
            headerName: 'Name',
            flex: 1,
            minWidth: 140,
            renderCell: (params: GridRenderCellParams<Booking>) => (
                <Link
                    href={`/tee-time-management/${params.row._id}`}
                    style={{
                        color: "#1976d2",
                        textDecoration: "underline",
                        cursor: "pointer"
                    }}
                >
                    {params?.row?.customerId?.name}
                </Link>
            ),
        },

        // {
        //     field: 'email',
        //     headerName: 'Contact Info',
        //     flex: 1,
        //     renderCell: (params: GridRenderCellParams<Booking>) => (
        //         <Box display="flex" flexDirection="column">
        //             <Typography variant="body2">{params.row.customerId.email}</Typography>
        //             <Typography variant="body2" color="text.secondary" fontSize="0.85rem">
        //                 {params.row.customerId.phone}
        //             </Typography>
        //         </Box>
        //     ),
        // },

        {
            field: 'startDate', headerName: 'Booking Date', flex: 1, minWidth: 130, renderCell: (params) => {
                const dateValue = params.row.createdAt || params.row.startDateTime || params.row.customerId?.startDate;

                if (!dateValue) return '--';

                const formattedDate = moment(dateValue).format('MMM DD, YYYY');

                return (
                    <Box
                        display="flex"
                        justifyContent="start"
                        alignItems="center"
                        width="100%"
                        height="100%"
                    >
                        <Typography
                            variant="body2"
                            sx={{ textAlign: 'center' }}
                        >
                            {formattedDate}
                        </Typography>
                    </Box>

                );
            },
        },
        {
            field: 'bookingType', headerName: 'Booking Type', flex: 1, minWidth: 130,
            renderCell: (params: any) => {
                const value = params.value || '';
                const formattedValue =
                    value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
                return formattedValue;
            },

        },
        {
            field: 'bookingStatus',
            headerName: 'Booking Status',
            flex: 1,
            minWidth: 160,
            sortable: false,
            renderCell: (params) => {
                const status = params.row.bookingStatus || 'pending';

                const statusColorMap: Record<string, 'warning' | 'info' | 'success' | 'error' | 'light'> = {
                    pending: 'warning',
                    confirmed: 'info',
                    completed: 'success',
                    canceled: 'error',
                };

                const badgeColor = statusColorMap[status] || 'light';
                const label = status.charAt(0).toUpperCase() + status.slice(1);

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
                                    {label === 'Canceled' ? 'Cancelled' : label}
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
                                <MenuItem
                                    key={option.value}
                                    value={option.value}
                                    sx={{ py: 1 }}
                                >
                                    <Badge
                                        size="sm"
                                        variant="light"
                                        color={statusColorMap[option.value] || 'light'}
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
            headerName: 'Actions',
            width: 100,
            sortable: false,
            renderCell: (params: GridRenderCellParams<Booking>) => {
                const canAssignCaddy = params.row.caddyCart === true;
                const isCaddyAssign = Boolean(params.row.caddyId);
                const isPaid = params.row.paymentStatus === 'paid';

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
                            <MenuItem
                                onClick={() => {
                                    handleOpenEdit(params.row);
                                }}
                            >
                                <Edit fontSize="small" style={{ marginRight: 8 }} /> Edit
                            </MenuItem>
                            <MenuItem
                                onClick={() => {
                                    handleClosePopover();
                                    handleOpenAssignSlots(params.row);
                                }}
                            >
                                <EventAvailable fontSize="small" style={{ marginRight: 8 }} /> Assign Slot
                            </MenuItem>
                            <MenuItem
                                disabled={!canAssignCaddy || isCaddyAssign}
                                onClick={() => {
                                    handleClosePopover();
                                    handleOpenAssignCaddy(params.row);
                                }}
                            >
                                <Person fontSize="small" style={{ marginRight: 8 }} /> Assign Caddy
                            </MenuItem>
                            <MenuItem
                                disabled={isPaid}
                                onClick={() => {
                                    handleClosePopover();
                                    handleOpenPayment(params.row);
                                }}
                            >
                                <Payment fontSize="small" style={{ marginRight: 8 }} /> Make Payment
                            </MenuItem>
                            <MenuItem
                                onClick={() => {
                                    handleClosePopover();
                                    handleDelete();
                                }}
                                sx={{ color: 'error.main' }}
                            >
                                <Delete fontSize="small" style={{ marginRight: 8 }} /> Delete
                            </MenuItem>
                        </Popover>
                    </>
                );
            },
        },
    ];

    const handleClick = (event: React.MouseEvent<HTMLElement>, row: Booking) => {
        setAnchorEl(event.currentTarget);
        setRowData(row);
    };

    const handleClosePopover = () => {
        setAnchorEl(null);
    };

    const handleOpenEdit = (row: Booking) => {
        setRowData(row);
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
    };

    const handleCloseDelete = () => {
        setOpenDelete(false);
        setRowData(null);
        handleClosePopover();
    };

    const handleOpenAssignCaddy = (row: any) => {
        setRowData(row);
        setOpenAssignCaddy(true);
    };

    const handleCloseAssignCaddy = () => {
        setRowData(null);
        setOpenAssignCaddy(false);
    };

    const fetchCourses = async () => {
        try {
            await getAllCourses();
        } catch (error) {
            console.error('Error fetching courses:', error);
        }
    };

    useEffect(() => {
        fetchCourses();
    }, [open, openDelete]);

    const fetchAllBookings = async () => {
        try {
            const response = await getBooking() as Booking[];
            const filterData = response?.filter((data: Booking) => data?.customerId?.role === "member")
            setBookings(filterData as Booking[]);
        } catch (error) {
            console.error('Error fetching data:', error);
        }
    };

    useEffect(() => {
        fetchAllBookings();
    }, [open, openDelete, openAssignSlot, openAssignCaddy, openPayment]);

    const handleOpenAssignSlots = (row: Booking) => {
        setRowData(row);
        setOpenAssignSlot(true);
    }
    const handleCloseAssignSlots = () => {
        setRowData(null);
        setOpenAssignSlot(false);
    }

    return (
        <>
            <AddPayment open={openPayment} handleClose={handleClosePayment} data={rowData} />
            <AssignCaddy open={openAssignCaddy} handleClose={handleCloseAssignCaddy} id={rowData?._id} />
            <TeeTimeBooking open={open} handleClose={handleCloseAdd} data={rowData} />
            <DeleteBooking open={openDelete} handleClose={handleCloseDelete} id={rowData?._id || ''} />
            <Box sx={{ width: '100%', minWidth: 0 }}>
                <Stack direction="row" alignItems="center" mb={3} justifyContent="space-between">
                    <Typography variant="h6">Tee-Time Management</Typography>
                    <Button variant="contained" startIcon={<Add />} onClick={handleOpenAdd} disabled={slotsAvailable === false} sx={{ textTransform: 'none' }}>
                        New Booking
                    </Button>
                </Stack>

                
                <TableSearchCard
                    value={search}
                    onChange={(value) => {
                        setSearch(value);
                        setPaginationModel((prev) => ({ ...prev, page: 0 }));
                    }}
                    placeholder="Search bookings..."
                    endAction={
                        <Select
                            options={bookingStatusOptions}
                            value={bookingStatus}
                            placeholder="Booking Status"
                            className="h-10"
                            onChange={(value) => {
                                setBookingStatus(value);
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
            <AssignSlotModalWithTabs open={openAssignSlot} onClose={handleCloseAssignSlots} data={rowData} onSlotsLoaded={setSlotsAvailable} />
        </>
    );
}
