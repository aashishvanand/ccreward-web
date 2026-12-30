"use client";

import { useState } from "react";
import {
  ButtonBase,
  IconButton,
  Menu,
  MenuItem,
  Typography,
  Box,
  Tooltip,
  CircularProgress,
} from "@mui/material";
import { ArrowDropDown as ArrowDropDownIcon, Public as PublicIcon } from "@mui/icons-material";
import { useRegion, REGIONS } from "@/core/providers/RegionContext";
import { REGION_CONFIG } from "@/core/config/regions";

const RegionSelector = () => {
  // ✅ USE CONTEXT ONLY - NO DIRECT LOCALSTORAGE ACCESS
  const { region, setRegion, regionName, hasUserSetRegion, isInitialized } = useRegion();
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);

  // ✅ REMOVED: All localStorage initialization and state management
  // ✅ REMOVED: displayRegion state - use context region directly

  const handleClick = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleRegionChange = (newRegion) => {
    // Close the menu first
    handleClose();
    
    // Skip if trying to set the same region
    if (newRegion === region) {
      return;
    }
    
    // ✅ USE CONTEXT METHOD ONLY - NO DIRECT LOCALSTORAGE
    setRegion(newRegion);
  };

  // ✅ SHOW LOADING STATE WHILE REGION INITIALIZES
  if (!isInitialized) {
    return (
      <Tooltip title="Loading region...">
        <IconButton disabled color="inherit" size="small">
          <CircularProgress size={16} />
        </IconButton>
      </Tooltip>
    );
  }

  // ✅ HANDLE CASE WHERE REGION IS NOT SET
  if (!region) {
    return (
      <Tooltip title="Please select a region">
        <IconButton disabled color="inherit" size="small">
          <PublicIcon />
          <Typography variant="caption" sx={{ display: { xs: "none", sm: "inline" } }}>
            --
          </Typography>
        </IconButton>
      </Tooltip>
    );
  }

  // ✅ ADD VISUAL INDICATOR FOR AUTO-DETECTED VS USER-SELECTED
  const regionIndicator = hasUserSetRegion ? "" : " (Auto)";

  return (
    <>
      <Tooltip title={`Region: ${regionName}${regionIndicator}`}>
        <ButtonBase
          id="region-button"
          aria-controls={open ? "region-menu" : undefined}
          aria-haspopup="true"
          aria-expanded={open ? "true" : undefined}
          onClick={handleClick}
          aria-label={`Region: ${regionName} (${region}). Change region`}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.5,
            pl: 1,
            pr: 0.25,
            py: 0.5,
            border: 1,
            // Figma's input border, from the theme so it also shows in dark mode
            borderColor: (theme) => `rgba(${theme.vars.palette.common.onBackgroundChannel} / 0.23)`,
            borderRadius: 5,
            "&:hover": { bgcolor: "action.hover" },
            "&.Mui-focusVisible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 },
          }}
        >
          {/* A globe, not the flag: Windows shows flag emoji as letters ("IN IN") */}
          <PublicIcon sx={{ fontSize: 18, color: "text.secondary" }} />
          <Typography component="span" variant="subtitle2" sx={{ display: { xs: "none", sm: "inline" } }}>
            {region}
          </Typography>
          <ArrowDropDownIcon sx={{ fontSize: 18, color: "text.secondary" }} />
        </ButtonBase>
      </Tooltip>
      
      <Menu
        id="region-menu"
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        slotProps={{
          list: {
            "aria-labelledby": "region-button",
          }
        }}
      >
        {Object.entries(REGIONS).map(([code, name]) => (
          <MenuItem
            key={code}
            onClick={() => handleRegionChange(code)}
            selected={region === code}
            disabled={region === code} // Disable the currently selected region
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              {REGION_CONFIG[code].flag} {name}
              {region === code && !hasUserSetRegion && (
                <Typography variant="caption" sx={{ ml: 1, color: "text.secondary" }}>
                  (Auto)
                </Typography>
              )}
            </Box>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};

export default RegionSelector;