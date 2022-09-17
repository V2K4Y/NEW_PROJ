import { Component } from 'react'
import './SchoolBookDemo.css'
import Figure from '../../../assets/coaching_mobile_top_figure.png'
import CoachingFormPopupButton from '../../coaching/mobile/CoachingFormPopupButton'

class SchoolBookDemo extends Component {

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <p className="school_top_heading">
                        <span style={{ fontSize: "1.5em" }}>Make Your</span><br />
                        <span style={{ fontSize: "1.7em", color: "#2B5AA9" }}>School</span><br />
                        <span style={{ fontSize: "1.2em" }}>Future-Ready With Gibbon</span>
                    </p>
                    <img src={Figure} alt='figure' width="100%" />
                    <CoachingFormPopupButton
                        button_text="Schedule A Demo" 
                        logo='logo_school.png'
                    />
                    <div className="school_arrow_container">
                        <a href="#educators"><div  className="school_arrow"></div></a>
                    </div>
                </div>
            </div>
        )
    }
}

export default SchoolBookDemo