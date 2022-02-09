import React from "react";
import "./CoachingTrustedBy.css";
import Container from "react-bootstrap/Container";
import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}
const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));

const CoachingTrustedBy = () => {
    const trusted_by_images = [
        {
            image1: images['trusted_by_1.png'].default,
            image2: images['trusted_by_2.png'].default,
            text_1_1: "3,000+",
            text_1_2: "10,000+",
            text_2_1: "Brands",
            text_2_2: "Institutes",
        },
        {
            image1: images['trusted_by_3.png'].default,
            image2: images['trusted_by_4.png'].default,
            text_1_1: "20,000+",
            text_1_2: "2,00,00,000+",
            text_2_1: "Teachers",
            text_2_2: "Students",
        },
    ]
    return (
        <Container className="mobile_trusted_by_container" style={{ width: "auto" }}>
            <p className="mobile_trusted_by_heading"> Trusted By </p>
            {trusted_by_images.map((trusted_by) => {
                return (
                    <Row>
                        <Col className="mobile_trusted_by_col">
                            <img src={trusted_by.image1} alt="trusted_by" />
                            <p className="mobile_trusted_by_txt1"> {trusted_by.text_1_1}</p>
                            <p className="mobile_trusted_by_txt2"> {trusted_by.text_2_1}</p>
                        </Col>
                        <Col className="mobile_trusted_by_col">
                            <img src={trusted_by.image2} alt="trusted_by" />
                            <p className="mobile_trusted_by_txt1"> {trusted_by.text_1_2}</p>
                            <p className="mobile_trusted_by_txt2"> {trusted_by.text_2_2_}</p>
                        </Col>
                    </Row>
                );
            })}
        </Container>
    )
}

export default CoachingTrustedBy


