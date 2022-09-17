import { Component } from 'react';
import Coaching_img1 from '../../../assets/desktop_coaching_img1.png';
import DesktopCoachingFormPopupButton from '../../coaching/desktop/DesktopCoachingFormPopupButton';
import './DesktopSchoolBookDemo.css';
import DesktopCoachingTrustedBy from '../../coaching/desktop/DesktopCoachingTrustedBy'

class DesktopSchoolBookDemo extends Component {

    render() {

        return (
            <div className="row desktop_banner desktop_main_container">
                <div className="col-12">
                    <div className="row">
                        <div className="col-7">
                            <span className="school_desktop_banner_heading1"> Make Your <br /> <span style={{ color: "#2B5AA9" }}>School</span><br /></span>
                            <span className="school_desktop_banner_heading1">Future-Ready with Gibbon</span>
                            <div className="desktop_school_demo_button">
                                <DesktopCoachingFormPopupButton
                                    button_text="Schedule A Demo"
                                    logo='logo_school.png'
                                />
                            </div>
                        </div>
                        <div className="col-5">
                            <div className="desktop_school_brand_img_container">
                                <img src={Coaching_img1} alt='brand' />
                            </div>
                        </div>
                    </div>
                    <div style={{marginTop:"3%"}}>
                        <DesktopCoachingTrustedBy
                            text_1="Schools"
                            text_2="Cities"
                            text_3="1000+" />
                    </div>
                    <div className="row desktop_school_arrow_container">
                        <a href="#educators"><div className="desktop_school_arrow"></div></a>
                    </div>
                </div>
            </div>

        )
    }
}

export default DesktopSchoolBookDemo
