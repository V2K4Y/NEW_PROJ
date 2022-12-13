import './App.css';
import L2Page from './l2_page/L2Page';
import SliderLayout from './slider_for_branding/SliderLayout';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import { HOSTED_URL } from './Constant';

function App() {
    return (
        <Router>
            <Routes>
                <Route path={HOSTED_URL} element={<SliderLayout />} />
                <Route path={`${HOSTED_URL}/l2_page`} element={<L2Page />} />
            </Routes>
        </Router>
    );
}

export default App;