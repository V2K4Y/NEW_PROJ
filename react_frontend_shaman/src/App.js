import './App.css';
import L2Page from './l2_page/L2Page';
import SliderLayout from './slider_for_branding/SliderLayout';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';

function App() {

  return (
    <Router>
      <Routes>
        <Route path='/' element={<L2Page />} />
        <Route path='/slider' element={<SliderLayout />} />
      </Routes>
    </Router>
  );
}

export default App;
