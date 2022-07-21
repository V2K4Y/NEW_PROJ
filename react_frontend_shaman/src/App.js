import './App.css';
import L2Page from './l2_page/L2Page'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';

function App() {
  return (
      <Router>
      <Routes>
        <Route path='/exams_nw' element={<L2Page/>} />
      </Routes>
    </Router>
  );
}

export default App;
