import './App.css';
import L2Page from './l2_page/L2Page';
import SliderLayout from './slider_for_branding/SliderLayout';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import { HOSTED_URL, isIosAppOrPwaOpened, isPWAApp } from './Constant';
import useLanguageSetup from './hooks/useLanguageSetup';
import usePWAConfig from './hooks/usePWAConfig';
import { handleEventsForMweb } from './utils/handleEventsForMweb';
import useIosAppUrlFetcher from './hooks/useIosAppUrlFetcher';

function App() {
    handleEventsForMweb();
    const is_language_set = useLanguageSetup();
    useIosAppUrlFetcher();
    usePWAConfig();

    return (
        <Router>
            <Routes>
                <Route path={HOSTED_URL} element={
                    isIosAppOrPwaOpened() 
                        ? (is_language_set 
                            ? <SliderLayout /> 
                            : isPWAApp() ? <SliderLayout /> : null
                        )
                        : <L2Page />
                    }
                />
                <Route path={`${HOSTED_URL}/l2_page`} element={<L2Page />} />
                {/* Wild card route defined to handle mWeb python routes */}
                <Route path='*' element={<L2Page />} />
            </Routes>
        </Router>
    );
}

export default App;