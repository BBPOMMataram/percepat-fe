// src/redux/features/alertSlice.ts
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

type AlertType = "success" | "error";

interface AlertState {
  type: AlertType | null;
  message: string | null;
  description: string | null;
}

const initialState: AlertState = {
  type: null,
  message: null,
  description: null,
};

const TECHNICAL_ERROR_PATTERN =
  /SQLSTATE|stream_socket_client|php_network_getaddresses|getaddrinfo|Connection could not be established|Call to a member function|Call to undefined|Undefined array key|Undefined property|Trying to access array offset|Stack trace|Illuminate\\|App\\Http\\|cURL error|ECONNREFUSED|No Message from Backend/i;

const FRIENDLY_SERVER_ERROR =
  "Terjadi kesalahan pada sistem. Silakan coba lagi beberapa saat atau hubungi admin.";

const sanitizeErrorText = (text: string | null | undefined): string => {
  const raw = (text ?? "").trim();
  if (!raw || TECHNICAL_ERROR_PATTERN.test(raw)) {
    if (raw) {
      console.error("[Technical Error Detail]:", raw);
    }
    return FRIENDLY_SERVER_ERROR;
  }
  return raw;
};

const alertSlice = createSlice({
  name: "alert",
  initialState,
  reducers: {
    showAlert: (
      state,
      action: PayloadAction<{ type: AlertType; message: string; description: string }>
    ) => {
      state.type = action.payload.type;
      if (action.payload.type === "error") {
        state.message = sanitizeErrorText(action.payload.message);
        state.description = sanitizeErrorText(action.payload.description);
      } else {
        state.message = action.payload.message;
        state.description = action.payload.description;
      }
    },
    clearAlert: (state) => {
      state.type = null;
      state.message = null;
      state.description = null;
    },
  },
});

export const { showAlert, clearAlert } = alertSlice.actions;
export default alertSlice.reducer;
