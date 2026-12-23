"use client";

import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogActions,
  Typography,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Radio,
  RadioGroup,
  Alert,
  useTheme,
  alpha,
} from "@mui/material";
import { LocationOn, VpnKey } from "@mui/icons-material";
import { REGION_CODES, REGION_CONFIG } from "@/core/config/regions";

const regions = REGION_CODES.map((code) => ({
  code,
  name: REGION_CONFIG[code].name,
  flag: REGION_CONFIG[code].flag,
  description: `Access ${REGION_CONFIG[code].adjective} credit cards and rewards`,
}));

// "India and Singapore"
const regionNames = new Intl.ListFormat("en").format(regions.map(({ name }) => name));

const RegionSelectionModal = ({ open, onRegionSelect, detectedCountry }) => {
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [showVpnNotice, setShowVpnNotice] = useState(false);
  const theme = useTheme();

  useEffect(() => {
    // Show the notice when the detected country isn't supported
    if (detectedCountry && !REGION_CODES.includes(detectedCountry)) {
      setShowVpnNotice(true);
    }
  }, [detectedCountry]);

  const handleConfirm = () => {
    if (selectedRegion) {
      onRegionSelect(selectedRegion);
    }
  };

  const handleDialogClose = (_event, reason) => {
    if (reason === "backdropClick" || reason === "escapeKeyDown") {
      return;
    }
  };

  const getNoticeMessage = () => {
    if (detectedCountry) {
      return `We detected you're browsing from ${detectedCountry}. Since ccreward currently supports ${regionNames}, please select the region most relevant to you.`;
    }
    return "We couldn't detect your location. Please select your region to continue.";
  };

  return (
    <Dialog
      aria-labelledby="region-dialog-title"
      open={open}
      onClose={handleDialogClose}
      maxWidth="sm"
      fullWidth
      slotProps={{
        backdrop: {
          sx: {
            backdropFilter: 'blur(4px)',
            backgroundColor: 'rgba(0, 0, 0, 0.7)',
          }
        },

        paper: {
          sx: {
            borderRadius: 3,
            maxWidth: '500px',
            m: 2,
          }
        }
      }}>
      <DialogContent sx={{ p: 4, pb: 2 }}>
        {/* Header */}
        <Box sx={{ textAlign: 'center', mb: 4 }}>
          <LocationOn 
            sx={{ 
              fontSize: 60, 
              color: 'primary.main', 
              mb: 2,
              filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.1))'
            }} 
          />
          <Typography id="region-dialog-title" 
            variant="h4" 
            component="h2" 
            gutterBottom
            sx={{ 
              fontWeight: 700,
              color: 'text.primary',
              mb: 1
            }}
          >
            Choose Your Region
          </Typography>
          <Typography
            variant="body1"
            sx={{
              color: "text.secondary",
              fontSize: '1rem'
            }}>
            Select your region to access relevant credit card data
          </Typography>
        </Box>

        {/* VPN/Country Notice */}
        {(showVpnNotice || detectedCountry) && (
          <Alert 
            severity="info" 
            icon={<VpnKey />}
            sx={{ mb: 3 }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
              Region Selection Required
            </Typography>
            <Typography variant="body2">
              {getNoticeMessage()}
            </Typography>
          </Alert>
        )}

        {/* Region options: native radios, so Tab, arrow keys and screen readers work */}
        <RadioGroup
          aria-labelledby="region-dialog-title"
          name="region"
          value={selectedRegion}
          onChange={(event) => setSelectedRegion(event.target.value)}
          sx={{ mb: 3, flexWrap: 'nowrap' }}
        >
          {regions.map((region, index) => (
            <Card
              key={region.code}
              component="label"
              sx={{
                display: 'block',
                flexShrink: 0,
                mb: 2,
                cursor: 'pointer',
                border: 2,
                borderColor: selectedRegion === region.code ? 'primary.main' : 'divider',
                // the 'background.paper' path follows the active colour scheme; t.palette is always the light one
                backgroundColor: selectedRegion === region.code ? (t) => alpha(t.palette.primary.main, 0.12) : 'background.paper',
                transition: 'transform 0.3s ease-in-out, border-color 0.3s ease-in-out, box-shadow 0.3s ease-in-out, background-color 0.3s ease-in-out',
                transform: selectedRegion === region.code ? 'scale(1.02)' : 'scale(1)',
                boxShadow: selectedRegion === region.code ? 4 : 1,
                '&:hover': {
                  borderColor: 'primary.main',
                  backgroundColor: (t) => alpha(t.palette.primary.main, selectedRegion === region.code ? 0.12 : 0.08),
                  transform: 'scale(1.01)',
                  boxShadow: 3,
                },
                '&:has(:focus-visible)': {
                  outline: '3px solid',
                  outlineColor: 'primary.main',
                  outlineOffset: '2px',
                },
              }}
            >
              <CardContent component="span" sx={{ display: 'flex', alignItems: 'center', gap: 3, p: 3, '&:last-child': { pb: 3 } }}>
                <Typography component="span" aria-hidden="true" sx={{ fontSize: '2.5rem', lineHeight: 1.2 }}>
                  {region.flag}
                </Typography>
                <Box component="span" sx={{ flex: 1 }}>
                  <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                    <Typography variant="h6" component="span" sx={{ fontWeight: 600 }}>
                      {region.name}
                    </Typography>
                    <Chip
                      component="span"
                      label="Supported"
                      size="small"
                      color="success"
                      variant="filled"
                      sx={{ fontSize: '0.75rem', height: 20, fontWeight: 600 }}
                    />
                  </Box>
                  <Typography
                    variant="body2"
                    component="span"
                    sx={{ display: 'block', color: "text.secondary", fontSize: '0.9rem' }}
                  >
                    {region.description}
                  </Typography>
                </Box>
                <Radio value={region.code} autoFocus={index === 0} />
              </CardContent>
            </Card>
          ))}
        </RadioGroup>
      </DialogContent>
      <DialogActions sx={{ p: 4, pt: 0 }}>
        <Box sx={{ width: '100%' }}>
          <Button
            variant="contained"
            fullWidth
            size="large"
            onClick={handleConfirm}
            disabled={!selectedRegion}
            sx={{ 
              py: 1.5,
              fontSize: '1.1rem',
              fontWeight: 600,
              borderRadius: 2,
              textTransform: 'none',
              boxShadow: selectedRegion ? 3 : 1,
              '&:hover': {
                boxShadow: selectedRegion ? 6 : 1,
                transform: selectedRegion ? 'translateY(-1px)' : 'none',
              },
              transition: 'transform 0.2s ease-in-out, box-shadow 0.2s ease-in-out',
            }}
          >
            {selectedRegion
              ? `Continue with ${regions.find(r => r.code === selectedRegion)?.name}`
              : "Select a region to continue"}
          </Button>
          
          <Typography
            variant="caption"
            sx={{
              color: "text.secondary",
              display: 'block',
              textAlign: 'center',
              mt: 2,
              fontSize: '0.8rem',
              lineHeight: 1.4
            }}>
            You can change your region later using the region selector in the header
          </Typography>
        </Box>
      </DialogActions>
    </Dialog>
  );
};

export default RegionSelectionModal;
