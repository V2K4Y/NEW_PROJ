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
                </div>
                <div className="col-12">
                    <CoachingFormPopupButton
                        button_text="schedule A Demo" />
                </div>
                <div className="col-12 school_arrow_container">
                    <div className="school_arrow"></div>
                </div>
            </div>
        )
    }
}

export default SchoolBookDemo