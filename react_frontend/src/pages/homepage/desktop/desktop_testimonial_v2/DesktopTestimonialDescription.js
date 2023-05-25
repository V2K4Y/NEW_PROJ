import './DesktopTestimonialDescription.css'
import { Component } from 'react'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const path_name = window.location.pathname;
const images = importAll(require.context('../../mobile/testimonial_v2/assets', false, /\.(png|jpe?g|svg)$/));

class DesktopTestimonialDescription extends Component {

    constructor(props) {
        super(props)
        this.desktop_testimonial_top_content = [
            {
                image: images['tst_v2_desc_1.png'].default,
                heading: "3 Lakhs+ / Month",
                content: "Earning",
            },
            {
                image: images['tst_v2_desc_2.png'].default,
                heading: "20K+ Students",
                content: "Monthly Enrollment",
            },
            {
                image: images['tst_v2_desc_3.png'].default,
                heading: "24X7",
                content: "Support Available",
            },
            {
                image: images['tst_v2_desc_4.png'].default,
                heading: "30 Minutes",
                content: "To be Online-Ready",
            }
        ]
    }

    render() {
        return (
            <div className='row testimonial_v2_description_row text-center' style={path_name === '/ppc' ? { padding: '2%', maxWidth: '100%', marginLeft: '0%' } : { maxWidth: '75%', marginLeft: '13%' }}>
                {this.desktop_testimonial_top_content.map((desktop_testimonial_top, index) => {
                    return (
                        <div className="col-3" key={index}>
                            <div className="testimonial_description_v2_images_container">
                                <img src={desktop_testimonial_top.image} loading="lazy" alt='description' />
                            </div>
                            <div className="desktop_testimonial_description_text_V2_1" style={path_name === '/ppc' ? { fontSize: '.9vw', marginTop: '.8em', marginBottom: '.8em' } : {}}>{desktop_testimonial_top.heading}</div>
                            <div className="desktop_testimonial_description_text_V2_2" style={path_name === '/ppc' ? { fontSize: '.8vw' } : {}}>{desktop_testimonial_top.content}</div>
                        </div>
                    );
                })}
            </div>
        )
    }
}

export default DesktopTestimonialDescription