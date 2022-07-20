import './App.css';
import EcatologL2Page from './l2_page/EcatalogL2Page'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';

function App() {
  return (
      <Router>
      <Routes>
        <Route path='/exams_nw' element={<EcatologL2Page/>} />
      </Routes>
    </Router>
  );
}

export default App;
