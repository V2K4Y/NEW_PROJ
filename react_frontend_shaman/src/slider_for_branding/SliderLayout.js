import { Component } from 'react';
import { Carousel } from 'react-bootstrap';
import './SliderLayout.css';
import Lottie from "lottie-react";
import Slide1 from './slide1.json';
import Slide2 from './slide2.json';
import Slide3 from './slide3.json';
import Slide4 from './slide4.json';
import { IPHONE_HOME_URL } from '../Constant';

export default class SliderLayout extends Component {

  openApplication = () => {
    //Adding cookie name "pextn" to hide header and footer when page opened on iPhone.
    document.cookie = "pextn=1";
    window.open(`${IPHONE_HOME_URL}`, '_self');
  }

  render() {
    return (
      <Carousel className="slider_indicators" indicators={true} interval={null} controls={true} wrap={false}>
        <Carousel.Item>
          <Lottie animationData={Slide1} />
        </Carousel.Item>
        <Carousel.Item>
          <Lottie animationData={Slide2} />
        </Carousel.Item>
        <Carousel.Item>
          <Lottie animationData={Slide3} />
        </Carousel.Item>
        <Carousel.Item >
          <Lottie animationData={Slide4} />
          <Carousel.Caption>
            <button className="crousel_button" onClick={() => this.openApplication ()} > TAKE ME TO THE TESTS</button>
          </Carousel.Caption>
        </Carousel.Item>
      </Carousel>
    )
  }
}
