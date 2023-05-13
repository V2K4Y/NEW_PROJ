import { Component } from 'react'
import Card from 'react-bootstrap/Card'
import styles from './TestimonialDescription.module.css';

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}
const images = importAll(require.context('./assets', false, /\.(png|jpe?g|svg)$/));

class TestimonialDescription extends Component {
    constructor(props) {
        super(props)
        this.TESTIMONIAL_V2_DESCRIPTION = [
            {
                img: images['tst_v2_desc_1.png'].default,
                text_1: "3 Lakhs+ / Month",
                text_2: "Earning",
            },
            {
                img: images['tst_v2_desc_2.png'].default,
                text_1: "20K+ Students",
                text_2: "Monthly Enrollment",
            },
            {
                img: images['tst_v2_desc_3.png'].default,
                text_1: "24X7",
                text_2: "Support Available",
            },
            {
                img: images['tst_v2_desc_4.png'].default,
                text_1: "30+ Minutes",
                text_2: "To be Online-Ready",
            }
        ]
    }

    render() {
        return (
            <div className="row">
                {this.TESTIMONIAL_V2_DESCRIPTION.map((testimonial_v2_desc, index) => {
                    return (
                        <div className="col-6 gx-0" key={index} style={{ paddingBottom: '2%' }}>
                            {/* .gx-* classes can be used to control the horizontal gutter widths.The .container or .container-fluid parent may need to be adjusted if larger gutters are used too to avoid unwanted overflow.*/}
                            <Card className={styles.tst_v2_card}>
                                <div className={styles.tst_v2_card_img_container}>
                                    <img className={styles.tst_v2_card_img} loading="lazy" alt="testimonial_v2" src={testimonial_v2_desc.img} />
                                </div>
                                <div className={styles.tst_v2_card_content_text_1}>{testimonial_v2_desc.text_1}</div>
                                <div className={styles.tst_v2_card_content_text_2}>{testimonial_v2_desc.text_2}</div>
                            </Card>
                        </div>
                    );
                })}
            </div>
        )
    }
}

export default TestimonialDescription