"use client";

import React, { useEffect, useState } from "react";
import { Box, Card, Stack, Typography } from "@mui/material";
import { DataGrid, GridRenderCellParams } from "@mui/x-data-grid";
import TableStyle from "@/components/ui/table-style";
import TableSearchCard from "@/components/common/TableSearchCard";
import { sortLatestFirst } from "@/utils/tableConfig";
import { filterBySearch } from "@/utils/searchFilter";
import { getAllContactEnquiries } from "@/services/contactService";

type ContactEnquiry = {
  _id: string;
  fullName: string;
  clubName: string;
  email: string;
  phone?: string;
  operationType?: string;
  message?: string;
  agreedToTerms?: boolean;
  createdAt?: string;
};

const formatDate = (value?: string) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  });
};

export default function ContactEnquiriesPage() {
  const [rows, setRows] = useState<ContactEnquiry[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [paginationModel, setPaginationModel] = useState({
    page: 0,
    pageSize: 10,
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const data = (await getAllContactEnquiries()) as ContactEnquiry[];
        setRows(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Failed to load contact enquiries:", err);
        setRows([]);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const gridRows = sortLatestFirst(filterBySearch(rows, search)).map((row, index) => ({
    id: row._id || index + 1,
    sNo: index + 1,
    ...row,
  }));

  const columns = [
    { field: "sNo", headerName: "S.No", width: 70, sortable: false },
    { field: "fullName", headerName: "Full Name", flex: 1, minWidth: 140 },
    { field: "clubName", headerName: "Club / Company", flex: 1, minWidth: 150 },
    { field: "email", headerName: "Email", flex: 1, minWidth: 180 },
    {
      field: "phone",
      headerName: "Phone",
      flex: 0.8,
      minWidth: 120,
      renderCell: (params: GridRenderCellParams) => params.row.phone || "—",
    },
    {
      field: "operationType",
      headerName: "Operation Type",
      flex: 1,
      minWidth: 140,
    },
    {
      field: "message",
      headerName: "Message",
      flex: 1.4,
      minWidth: 200,
      renderCell: (params: GridRenderCellParams) => (
        <Typography
          variant="body2"
          sx={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            maxWidth: "100%",
          }}
          title={String(params.value || "")}
        >
          {params.value || "—"}
        </Typography>
      ),
    },
    {
      field: "createdAt",
      headerName: "Submitted",
      flex: 0.8,
      minWidth: 120,
      renderCell: (params: GridRenderCellParams) =>
        formatDate(params.row.createdAt),
    },
  ];

  return (
    <Box sx={{ width: "100%", minWidth: 0 }}>
      <Stack direction="row" alignItems="center" mb={3} justifyContent="space-between">
        <Typography variant="h6">Contact Enquiries</Typography>
      </Stack>

      <TableSearchCard
          value={search}
          onChange={(value) => {
              setSearch(value);
              setPaginationModel((prev) => ({ ...prev, page: 0 }));
          }}
          placeholder="Search enquiries by name, email, phone, club/company"
      />
      <TableStyle>
        <Card sx={{ width: "100%" }}>
          <DataGrid
            rows={gridRows}
            columns={columns}
            loading={loading}
            pagination
            paginationModel={paginationModel}
            onPaginationModelChange={setPaginationModel}
            pageSizeOptions={[10, 20, 50, 100]}
            getRowId={(row) => row._id || row.id}
            disableRowSelectionOnClick
            sx={{
              border: 0,
              width: "100%",
              "& .MuiDataGrid-row": { borderBottom: "1px solid #eee" },
              "& .MuiDataGrid-columnHeaders": {
                backgroundColor: "#fafafa",
                fontWeight: "bold",
              },
            }}
          />
        </Card>
      </TableStyle>
    </Box>
  );
}
