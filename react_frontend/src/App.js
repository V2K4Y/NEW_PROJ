import './App.css';
import React, { Component } from 'react'
import LandingPageHome from './Mobile/LandingPageHome';
import DesktopLandingPageHome from './Desktop/DesktopLandingPageHome';
import MobileLandingPageFormSubmitted from './Mobile/LandingPageFormSubmitted';
import DesktopLandingPageFormSubmitted from './Desktop/DesktopLandingPageFormSubmitted';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';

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
            <Route path='/' element={<LandingPageHome />} />
            <Route path='/submitted' element={<MobileLandingPageFormSubmitted />} />
          </Routes>
        </Router>
      );
    } else {
      return (
        <Router>
          <Routes>
            <Route path='/' element={<DesktopLandingPageHome />} />
            <Route path='/submitted' element={<DesktopLandingPageFormSubmitted />} />
          </Routes>
        </Router>
      );
    }
  }
}

export default App;

