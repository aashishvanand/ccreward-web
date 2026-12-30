"use client";

import React from 'react';
import { Box, Typography } from '@mui/material';
import PropTypes from 'prop-types';

const PageHeader = ({ title, subtitle, children }) => {
    return (
        <Box sx={{ mb: 4, textAlign: 'center' }}>
            <Typography
                variant="h2"
                component="h1"
                gutterBottom
                sx={{
                    fontWeight: "800",
                    "&": (theme) => ({
                      backgroundImage: `linear-gradient(45deg, ${theme.vars.palette.primary.main} 30%, ${theme.vars.palette.secondary.main} 90%)`,
                      ...theme.applyStyles('dark', {
                        backgroundImage: `linear-gradient(45deg, ${theme.vars.palette.primary.light} 30%, ${theme.vars.palette.secondary.light} 90%)`,
                      }),
                    }),
                    backgroundClip: 'text',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    mb: 1,
                }}>
                {title}
            </Typography>
            {subtitle && (
                <Typography
                    variant="body1"
                    component="p"
                    sx={{
                        color: "text.secondary",
                        maxWidth: 650,
                        mx: 'auto',
                    }}>
                    {subtitle}
                </Typography>
            )}
            {/* isolation keeps the zIndex: -1 glow inside this box, so a parent background can't cover it */}
            <Box sx={{ maxWidth: 700, mx: 'auto', mt: children ? 4 : 0, position: 'relative', isolation: 'isolate' }}>
                {/* Glow effect */}
                <Box sx={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    width: '90%',
                    height: '80%',
                    background: (theme) => `linear-gradient(90deg, rgba(${theme.vars.palette.primary.mainChannel} / 0.2), rgba(${theme.vars.palette.secondary.mainChannel} / 0.2))`,
                    filter: 'blur(40px)',
                    zIndex: -1,
                }} />
                {children}
            </Box>
        </Box>
    );
};

PageHeader.propTypes = {
    title: PropTypes.string.isRequired,
    subtitle: PropTypes.string,
    children: PropTypes.node
};

export default PageHeader;
