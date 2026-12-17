import styled from 'styled-components';

const SimandalikaText = () => {
  return (
    <StyledWrapper>
      <a href="#" className="btn-shine">SI MANDALIKA</a>
    </StyledWrapper>
  );
}

const StyledWrapper = styled.div`
  display: inline-block;

  .btn-shine {
    display: inline-block;
    padding: 6px 0;
    color: #868686;
    background-color: #868686;
    background-image: linear-gradient(
      115deg,
      rgba(255, 255, 255, 0) 0%,
      rgba(255, 255, 255, 0.95) 50%,
      rgba(255, 255, 255, 0) 100%
    );
    background-size: 90px 100%;
    background-repeat: no-repeat;
    background-position: -120px 0;
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
    animation: shine 3.5s infinite linear;
    -webkit-text-size-adjust: none;
    font-weight: 700;
    font-size: 40px;
    line-height: 1.1;
    text-decoration: none;
    white-space: nowrap;
    font-family: sans-serif;
  }

  @keyframes shine {
    0% {
      background-position: -120px 0;
    }
    42% {
      background-position: calc(100% + 120px) 0;
    }
    100% {
      background-position: calc(100% + 120px) 0;
    }
  }
`;

export default SimandalikaText;
