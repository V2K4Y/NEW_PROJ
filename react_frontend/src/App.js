import './App.css';
import React, { Component } from 'react'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import GibbonLandingPageHome from './pages/homepage/mobile/GibbonLandingPageHome';
import DesktopGibbonLandingPageHome from './pages/homepage/desktop/DesktopGibbonLandingPageHome';
import LandingPageFormSubmitted from './pages/general_components/mobile/LandingPageFormSubmitted';
import DesktopLandingPageFormSubmitted from './pages/general_components/desktop/DesktopLandingPageFormSubmitted';
import DesktopCoachingLandingPageHome from './pages/coaching/desktop/DesktopCoachingLandingPageHome';
import CoachingLandingPageHome from './pages/coaching/mobile/CoachingLandingPageHome';
import SchoolLandingPageHome from './pages/school/mobile/SchoolLandingPageHome';
import DesktopSchoolLandingPageHome from './pages/school/desktop/DesktopSchoolLandingPageHome';
import DesktopPPCLandingPage from './pages/ppc/desktop/DesktopPPCLandingPage';
import PPCLandingPage from './pages/ppc/mobile/PPCLandingPage';

class App extends Component {
  constructor() {
    super();
    this.state = {
      width: window.innerWidth,
    };
  }

  componentWillMount() {
    window.addEventListener('resize', this.handleWindowSizeChange);
  }

  componentWillUnmount() {
    window.removeEventListener('resize', this.handleWindowSizeChange);
  }

  handleWindowSizeChange = () => {
    this.setState({ width: window.innerWidth });
  };

  render() {
    const { width } = this.state;
    const isMobile = width <= 992;

    if (isMobile) {
      return (
        <Router>
          <Routes>
            <Route path='/' element={<GibbonLandingPageHome />} />
            <Route path='/submitted' element={<LandingPageFormSubmitted />} />
            <Route path='/coaching' element={<CoachingLandingPageHome />} />
            <Route path='/school' element={<SchoolLandingPageHome />} />
            <Route path='/ppc' element={<PPCLandingPage />} />
          </Routes>
        </Router>
      );
    } else {
      return (
        <Router>
          <Routes>
            <Route path='/' element={<DesktopGibbonLandingPageHome />} />
            <Route path='/submitted' element={<DesktopLandingPageFormSubmitted />} />
            <Route path='/coaching' element={<DesktopCoachingLandingPageHome />} />
            <Route path='/school' element={<DesktopSchoolLandingPageHome />} />
            <Route path='/ppc' element={<DesktopPPCLandingPage />} />
          </Routes>
        </Router>
      );
    }
  }
}

export default App;
