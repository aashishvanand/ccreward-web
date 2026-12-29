"use client";

import { useState, useEffect, useRef } from 'react';
import { Box, Container, Typography, Button, Paper, Fade, useTheme, Alert } from '@mui/material';
import { Flag, Search } from '@mui/icons-material';
import MccSearch from './MccSearch';
import MccResults from './MccResults';
import QrPictureReader from './QrPictureReader';
import ReportMccForm from './ReportMccForm';
import Header from '@/shared/components/layout/Header';
import Footer from '@/shared/components/layout/Footer';
import PageHeader from '@/shared/components/layout/PageHeader';
import { fetchMCC } from '@/core/services/api';
import { useAuth } from '@/core/providers/AuthContext';
import SignInGate from '@/shared/components/auth/SignInGate';
import SignInDialog from '@/shared/components/auth/SignInDialog';

const MccLookup = () => {
    const theme = useTheme();
    const { user, loading, signInWithGoogle, signInWithApple } = useAuth();
    const [signInOpen, setSignInOpen] = useState(false);
    const [results, setResults] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);
    const [searchError, setSearchError] = useState('');
    // Only the latest search may change the page
    const latestSearch = useRef(0);
    const [isReportFormOpen, setIsReportFormOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    // Read mcc URL parameter for deep linking
    // Read in an effect (client only): window isn't available during SSR and
    // useSearchParams() would opt the page out of server rendering.
    const [initialMcc, setInitialMcc] = useState('');
    useEffect(() => {
        setInitialMcc(new URLSearchParams(window.location.search).get('mcc') || '');
    }, []);

    // A search made before sign-in finished, run once there is an account
    const [pendingQuery, setPendingQuery] = useState('');
    // The search box debounces and may call an older handleSearch; read the current state
    const authRef = useRef({ user, loading });
    authRef.current = { user, loading };

    const handleSearch = async (query) => {
        const searchId = ++latestSearch.current;
        setSearchQuery(query);
        setPendingQuery('');
        setSearchError('');
        if (!query.trim()) {
            setIsLoading(false);
            setResults([]);
            setHasSearched(false);
            return;
        }

        // Lookups need an account; signed out, the API refuses and the page showed "no results"
        if (!authRef.current.user) {
            setIsLoading(false); // the search this one replaced won't
            setPendingQuery(query);
            if (!authRef.current.loading) setSignInOpen(true);
            return;
        }

        setIsLoading(true);
        setHasSearched(true);

        try {
            const data = await fetchMCC(query);
            if (searchId !== latestSearch.current) return;
            // Ensure data is an array
            setResults(Array.isArray(data) ? data : []);
        } catch (error) {
            if (searchId !== latestSearch.current) return;
            setResults([]);
            setHasSearched(false); // not "no results": the search didn't run
            setSearchError(error.message);
        } finally {
            if (searchId === latestSearch.current) setIsLoading(false);
        }
    };

    useEffect(() => {
        if (user && pendingQuery) handleSearch(pendingQuery);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user, pendingQuery]);

    const handleReportSuccess = (message, severity) => {
        // You might want to show a snackbar here

    };

    return (
        <Box sx={{ position: 'relative', overflow: 'hidden', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
            <Header />
            {/* Ambient Background Elements */}
            <Container component="main" id="main" maxWidth="lg" sx={{ py: 6, position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
                <PageHeader 
                    title="MCC Lookup Tool" 
                    subtitle="Search by merchant name to find category codes and industry details."
                >
                    <MccSearch onSearch={handleSearch} initialValue={initialMcc} />
                </PageHeader>

                <SignInGate action="look up merchant codes" sx={{ mb: 3 }} />

                <QrPictureReader />

                {searchError && <Alert severity="error" sx={{ mb: 3 }}>{searchError}</Alert>}

                <Box sx={{ flex: 1, mb: 6 }}>
                    <Fade in={true} timeout={800}>
                        <Box>
                             <MccResults 
                                results={results} 
                                isLoading={isLoading} 
                                hasSearched={hasSearched} 
                            />
                        </Box>
                    </Fade>
                </Box>

                <Box sx={{ mt: 'auto', pt: 6, borderTop: `1px solid rgba(${theme.vars.palette.dividerChannel} / 0.1)`, display: 'flex', justifyContent: 'center' }}>
                    <Paper 
                        elevation={0} 
                        sx={{ 
                            p: 4, 
                            textAlign: 'center', 
                            bgcolor: `rgba(${theme.vars.palette.background.paperChannel} / 0.4)`,
                            backdropFilter: 'blur(10px)', 
                            borderRadius: 4,
                            maxWidth: 700,
                            width: '100%',
                            border: `1px solid rgba(${theme.vars.palette.dividerChannel} / 0.1)`
                        }}
                    >
                        <Typography
                            variant="subtitle1"
                            gutterBottom
                            sx={{
                                fontWeight: "700",
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 1
                            }}>
                            <Search fontSize="small" color="primary" /> Missing Data?
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                color: "text.secondary",
                                mb: 3
                            }}>
                            Can't find a merchant or spotted incorrect information? Help improve the database for everyone.
                        </Typography>
                        <Button 
                            variant="outlined" 
                            color="secondary" 
                            startIcon={<Flag />}
                            onClick={() => setIsReportFormOpen(true)}
                            sx={{ 
                                borderRadius: 3, 
                                px: 4,
                                py: 1,
                                borderWidth: 2,
                                '&:hover': {
                                    borderWidth: 2,
                                    bgcolor: `rgba(${theme.vars.palette.secondary.mainChannel} / 0.05)`
                                }
                            }}
                        >
                            Report Issue
                        </Button>
                    </Paper>
                </Box>

                <ReportMccForm 
                    open={isReportFormOpen} 
                    onClose={() => setIsReportFormOpen(false)} 
                    onSubmitSuccess={handleReportSuccess}
                />
                <SignInDialog
                    open={signInOpen}
                    onClose={() => setSignInOpen(false)}
                    onCancel={() => setSignInOpen(false)}
                    title="Sign in to look up merchant codes"
                    message="Merchant codes show once you sign in. It keeps your cards in sync with the ccreward app."
                    onGoogleSignIn={() => signInWithGoogle().then(() => setSignInOpen(false), () => {})}
                    onAppleSignIn={() => signInWithApple().then(() => setSignInOpen(false), () => {})}
                />
            </Container>
            <Footer />
        </Box>
    );
};

export default MccLookup;
